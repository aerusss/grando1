import { Prisma, prisma, type LeadStatus, type DealStage } from '@autocrm/database';
import type { z } from 'zod';
import type { pipelineQuerySchema } from './pipeline.schema.js';
import { leadService } from '../leads/lead.service.js';
import { dealService } from '../deals/deal.service.js';

type Query = z.infer<typeof pipelineQuerySchema>;

interface ActorContext {
  userId: string;
  tenantId: string;
  ip?: string;
  ua?: string;
}

const LEAD_COLUMNS: LeadStatus[] = [
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'NEGOTIATING',
  'PROPOSAL_SENT',
  'WON',
  'LOST',
];

const DEAL_COLUMNS: DealStage[] = [
  'INITIAL_CONTACT',
  'TEST_DRIVE',
  'NEGOTIATION',
  'FINANCING_ANALYSIS',
  'CONTRACT',
  'DELIVERY',
  'WON',
  'LOST',
];

interface ColumnPayload<TItem> {
  key: string;
  title: string;
  total: number;
  items: TItem[];
}

/**
 * Read-side aggregator for the Kanban view. The board can be driven by either
 * Leads (top-of-funnel, owned by the SDR/SALESPERSON) or Deals (sales execution,
 * owned by SALES/MANAGER). The frontend swaps modes via a tab.
 */
export class PipelineService {
  async board(tenantId: string, actorUserId: string, query: Query) {
    if (query.mode === 'deals') return this.dealsBoard(tenantId, actorUserId, query);
    return this.leadsBoard(tenantId, actorUserId, query);
  }

  // ------------------------------------------------------------
  // LEADS BOARD
  // ------------------------------------------------------------

  private async leadsBoard(tenantId: string, actorUserId: string, query: Query) {
    const baseWhere = this.leadsWhere(tenantId, actorUserId, query);

    const columns = await Promise.all(
      LEAD_COLUMNS.map(async (status): Promise<ColumnPayload<unknown>> => {
        const where: Prisma.LeadWhereInput = { ...baseWhere, status };
        const [items, total] = await prisma.$transaction([
          prisma.lead.findMany({
            where,
            take: query.pageSize,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              name: true,
              phone: true,
              source: true,
              status: true,
              aiScore: true,
              updatedAt: true,
              createdAt: true,
              assignee: { select: { id: true, name: true } },
              vehicle: {
                select: { id: true, brand: true, model: true, year: true, salePrice: true },
              },
              customer: { select: { id: true, name: true, phone: true } },
            },
          }),
          prisma.lead.count({ where }),
        ]);
        return {
          key: status,
          title: this.humanize(status),
          total,
          items,
        };
      }),
    );

    return { mode: 'leads' as const, columns };
  }

  private leadsWhere(tenantId: string, actorUserId: string, q: Query): Prisma.LeadWhereInput {
    const where: Prisma.LeadWhereInput = {
      tenantId,
      isArchived: false,
    };
    if (q.storeId) where.storeId = q.storeId;
    if (q.assigneeId === 'me') where.assigneeId = actorUserId;
    else if (q.assigneeId === 'unassigned') where.assigneeId = null;
    else if (typeof q.assigneeId === 'string') where.assigneeId = q.assigneeId;
    if (q.source) where.source = q.source as Prisma.LeadWhereInput['source'];
    if (q.search) {
      where.OR = [
        { name: { contains: q.search, mode: 'insensitive' } },
        { phone: { contains: q.search } },
        { email: { contains: q.search, mode: 'insensitive' } },
      ];
    }
    return where;
  }

  // ------------------------------------------------------------
  // DEALS BOARD
  // ------------------------------------------------------------

  private async dealsBoard(tenantId: string, actorUserId: string, query: Query) {
    const baseWhere = this.dealsWhere(tenantId, actorUserId, query);

    const columns = await Promise.all(
      DEAL_COLUMNS.map(async (stage): Promise<ColumnPayload<unknown>> => {
        const where: Prisma.DealWhereInput = { ...baseWhere, stage };
        const [items, total] = await prisma.$transaction([
          prisma.deal.findMany({
            where,
            take: query.pageSize,
            orderBy: { updatedAt: 'desc' },
            select: {
              id: true,
              stage: true,
              salePrice: true,
              closedAt: true,
              updatedAt: true,
              lead: { select: { id: true, name: true, source: true } },
              customer: { select: { id: true, name: true, phone: true } },
              vehicle: { select: { id: true, brand: true, model: true, year: true } },
              assignee: { select: { id: true, name: true } },
            },
          }),
          prisma.deal.count({ where }),
        ]);
        const cards = items.map((item) => {
          const row = item as {
            id: string;
            lead?: { name?: string; source?: string } | null;
            customer?: { name?: string; phone?: string } | null;
            vehicle?: { brand: string; model: string } | null;
          };
          const vehicleLabel = row.vehicle
            ? `${row.vehicle.brand} ${row.vehicle.model}`.trim()
            : undefined;
          return {
            id: row.id,
            name: row.lead?.name ?? row.customer?.name ?? vehicleLabel ?? 'Negócio',
            phone: row.customer?.phone,
            source: row.lead?.source,
          };
        });

        return {
          key: stage,
          title: this.humanize(stage),
          total,
          items: cards,
        };
      }),
    );

    return { mode: 'deals' as const, columns };
  }

  private dealsWhere(tenantId: string, actorUserId: string, q: Query): Prisma.DealWhereInput {
    const where: Prisma.DealWhereInput = { tenantId };
    if (q.assigneeId === 'me') where.assigneeId = actorUserId;
    else if (typeof q.assigneeId === 'string' && q.assigneeId !== 'unassigned')
      where.assigneeId = q.assigneeId;
    if (q.search) {
      where.OR = [
        { customer: { name: { contains: q.search, mode: 'insensitive' } } },
        { customer: { phone: { contains: q.search } } },
        { vehicle: { plate: { contains: q.search, mode: 'insensitive' } } },
      ];
    }
    return where;
  }

  // ------------------------------------------------------------
  // MOVE — write-side
  // ------------------------------------------------------------

  /**
   * Delegates to the right module so all business rules (status transitions,
   * commission emission on Deal WON, vehicle SOLD flag, audit log, automations)
   * keep flowing through the canonical service path.
   */
  async move(
    actor: ActorContext,
    payload:
      | { mode: 'leads'; itemId: string; toStatus: LeadStatus; reason?: string }
      | { mode: 'deals'; itemId: string; toStage: DealStage; reason?: string },
  ) {
    if (payload.mode === 'leads') {
      return leadService.changeStatus(actor, payload.itemId, payload.toStatus, payload.reason);
    }
    return dealService.moveStage(actor, payload.itemId, payload.toStage, payload.reason);
  }

  private humanize(key: string): string {
    return key
      .toLowerCase()
      .split('_')
      .map((p) => p.charAt(0).toUpperCase() + p.slice(1))
      .join(' ');
  }
}

export const pipelineService = new PipelineService();
