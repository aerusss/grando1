import {
  Prisma,
  prisma,
  type Deal,
  type DealStage,
} from '@autocrm/database';
import type { z } from 'zod';
import { dealRepository } from './deal.repository.js';
import {
  DEAL_STAGE_TRANSITIONS,
  type createDealSchema,
  type updateDealSchema,
  type listDealsQuerySchema,
  type closeDealSchema,
} from './deal.schema.js';
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from '../../shared/errors/index.js';
import { audit } from '../../shared/utils/audit.js';
import { logger } from '../../shared/utils/logger.js';
import { leadService } from '../leads/lead.service.js';

interface ActorContext {
  userId: string;
  tenantId: string;
  ip?: string;
  ua?: string;
}

type CreateInput = z.infer<typeof createDealSchema>;
type UpdateInput = z.infer<typeof updateDealSchema>;
type ListQuery = z.infer<typeof listDealsQuerySchema>;
type CloseInput = z.infer<typeof closeDealSchema>;

interface TenantSettings {
  commissionRatePercent?: number | string;
  [k: string]: unknown;
}

const DEFAULT_COMMISSION_RATE_PERCENT = 1;

export class DealService {
  // ============================================================
  // Reads
  // ============================================================

  async list(tenantId: string, query: ListQuery, actorUserId: string) {
    return dealRepository.findManyByTenant(tenantId, query, actorUserId);
  }

  async getById(tenantId: string, id: string) {
    const deal = await dealRepository.findById(tenantId, id);
    if (!deal) throw new NotFoundError('Deal');
    return deal;
  }

  async statsByStage(tenantId: string) {
    const grouped = await dealRepository.countByStage(tenantId);
    return grouped.map((g) => ({ stage: g.stage, count: g._count }));
  }

  // ============================================================
  // Mutations
  // ============================================================

  /**
   * Promote a Lead into a Deal. The Lead must already carry the references
   * required by a Deal (customer + vehicle + assignee). Deals are 1:1 with
   * Leads — re-promoting an existing Lead returns the existing Deal.
   */
  async createFromLead(actor: ActorContext, input: CreateInput): Promise<Deal> {
    const lead = await prisma.lead.findFirst({
      where: { id: input.leadId, tenantId: actor.tenantId },
      include: { customer: true, vehicle: true, assignee: true },
    });
    if (!lead) throw new NotFoundError('Lead');
    if (!lead.customerId) {
      throw new BadRequestError('Lead has no linked customer', 'LEAD_MISSING_CUSTOMER');
    }
    if (!lead.vehicleId) {
      throw new BadRequestError('Lead has no linked vehicle', 'LEAD_MISSING_VEHICLE');
    }
    if (!lead.assigneeId) {
      throw new BadRequestError(
        'Lead has no assignee — assign a salesperson before creating a Deal',
        'LEAD_MISSING_ASSIGNEE',
      );
    }
    if (lead.status === 'NEW' || lead.status === 'ARCHIVED' || lead.status === 'LOST') {
      throw new BadRequestError(
        `Lead must be at least CONTACTED to become a Deal (current: ${lead.status})`,
        'LEAD_INVALID_STATUS',
      );
    }

    const existing = await dealRepository.findByLeadId(actor.tenantId, lead.id);
    if (existing) {
      throw new ConflictError('Deal already exists for this lead', 'DEAL_ALREADY_EXISTS');
    }

    const deal = await dealRepository.create({
      tenantId: actor.tenantId,
      leadId: lead.id,
      customerId: lead.customerId,
      vehicleId: lead.vehicleId,
      assigneeId: lead.assigneeId,
      stage: 'INITIAL_CONTACT',
      salePrice: new Prisma.Decimal(input.salePrice),
      discount: input.discount ? new Prisma.Decimal(input.discount) : null,
      tradeInVehicle: input.tradeInVehicle,
      tradeInValue: input.tradeInValue ? new Prisma.Decimal(input.tradeInValue) : null,
      paymentMethod: input.paymentMethod,
      financingBank: input.financingBank,
      financingRate: input.financingRate ? new Prisma.Decimal(input.financingRate) : null,
      installments: input.installments,
      downPayment: input.downPayment ? new Prisma.Decimal(input.downPayment) : null,
      notes: input.notes,
    });

    // Move the Lead into NEGOTIATING so the Kanban reflects the promotion.
    if (lead.status !== 'NEGOTIATING' && lead.status !== 'PROPOSAL_SENT') {
      await leadService
        .changeStatus(actor, lead.id, 'NEGOTIATING', 'deal-created')
        .catch((err) =>
          logger.warn('failed to bump lead status on deal creation', {
            leadId: lead.id,
            error: (err as Error).message,
          }),
        );
    }

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'DEAL_CREATED',
      entity: 'Deal',
      entityId: deal.id,
      newData: { leadId: lead.id, salePrice: input.salePrice },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return deal;
  }

  async update(actor: ActorContext, id: string, input: UpdateInput): Promise<Deal> {
    const existing = await dealRepository.findById(actor.tenantId, id);
    if (!existing) throw new NotFoundError('Deal');
    if (existing.stage === 'WON' || existing.stage === 'LOST') {
      throw new BadRequestError(
        'Cannot edit a closed Deal — re-open it first',
        'DEAL_CLOSED',
      );
    }

    const data: Prisma.DealUncheckedUpdateInput = {};
    if (input.salePrice !== undefined) data.salePrice = new Prisma.Decimal(input.salePrice);
    if (input.discount !== undefined)
      data.discount = input.discount === null ? null : new Prisma.Decimal(input.discount);
    if (input.tradeInVehicle !== undefined) data.tradeInVehicle = input.tradeInVehicle;
    if (input.tradeInValue !== undefined)
      data.tradeInValue =
        input.tradeInValue === null ? null : new Prisma.Decimal(input.tradeInValue);
    if (input.paymentMethod !== undefined) data.paymentMethod = input.paymentMethod;
    if (input.financingBank !== undefined) data.financingBank = input.financingBank;
    if (input.financingRate !== undefined)
      data.financingRate =
        input.financingRate === null ? null : new Prisma.Decimal(input.financingRate);
    if (input.installments !== undefined) data.installments = input.installments;
    if (input.downPayment !== undefined)
      data.downPayment =
        input.downPayment === null ? null : new Prisma.Decimal(input.downPayment);
    if (input.notes !== undefined) data.notes = input.notes;

    const updated = await dealRepository.update(actor.tenantId, id, data);

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'DEAL_UPDATED',
      entity: 'Deal',
      entityId: id,
      newData: input as Record<string, unknown>,
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return updated;
  }

  async moveStage(actor: ActorContext, id: string, stage: DealStage, reason?: string) {
    const existing = await dealRepository.findById(actor.tenantId, id);
    if (!existing) throw new NotFoundError('Deal');
    if (existing.stage === stage) return existing;

    const allowed = DEAL_STAGE_TRANSITIONS[existing.stage];
    if (!allowed.includes(stage)) {
      throw new BadRequestError(
        `Invalid Deal stage transition ${existing.stage} → ${stage}`,
        'INVALID_STAGE_TRANSITION',
        { from: existing.stage, to: stage, allowed },
      );
    }

    if (stage === 'WON' || stage === 'LOST') {
      return this.close(actor, id, {
        outcome: stage,
        lostReason: stage === 'LOST' ? reason : undefined,
      });
    }

    const updated = await dealRepository.update(actor.tenantId, id, { stage });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'DEAL_STAGE_CHANGED',
      entity: 'Deal',
      entityId: id,
      oldData: { stage: existing.stage },
      newData: { stage, reason },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return updated;
  }

  /**
   * Terminal transition. When WON we:
   *   - mark the vehicle as SOLD with saleDate=now,
   *   - flip the Lead to WON,
   *   - create a Commission row using tenant default rate.
   * When LOST we just record the reason. All steps run inside a transaction
   * so the deal/vehicle/commission can't go out of sync.
   */
  async close(actor: ActorContext, id: string, input: CloseInput): Promise<Deal> {
    const existing = await dealRepository.findById(actor.tenantId, id);
    if (!existing) throw new NotFoundError('Deal');
    if (existing.stage === 'WON' || existing.stage === 'LOST') {
      throw new BadRequestError('Deal already closed', 'DEAL_CLOSED');
    }

    if (input.outcome === 'LOST') {
      const updated = await dealRepository.update(actor.tenantId, id, {
        stage: 'LOST',
        lostReason: input.lostReason,
        closedAt: new Date(),
      });

      await prisma.$transaction(async (tx) => {
        await tx.lead.update({
          where: { id: existing.leadId, tenantId: actor.tenantId },
          data: { status: 'LOST' },
        });
        await tx.vehicle.update({
          where: { id: existing.vehicleId, tenantId: actor.tenantId },
          data: { status: 'AVAILABLE', saleDate: null },
        });
      });

      audit({
        tenantId: actor.tenantId,
        userId: actor.userId,
        action: 'DEAL_CLOSED_LOST',
        entity: 'Deal',
        entityId: id,
        newData: { lostReason: input.lostReason },
        ipAddress: actor.ip,
        userAgent: actor.ua,
      });
      return updated;
    }

    // WON path — transactional
    const rate = await this.resolveCommissionRate(actor.tenantId);
    const updated = await prisma.$transaction(async (tx) => {
      const deal = await tx.deal.update({
        where: { id, tenantId: actor.tenantId },
        data: {
          stage: 'WON',
          closedAt: new Date(),
          contractUrl: input.contractUrl,
        },
      });

      await tx.vehicle.update({
        where: { id: existing.vehicleId, tenantId: actor.tenantId },
        data: { status: 'SOLD', saleDate: new Date() },
      });

      await tx.lead.update({
        where: { id: existing.leadId, tenantId: actor.tenantId },
        data: { status: 'WON' },
      });

      const salePrice = Number(deal.salePrice);
      const amount = (salePrice * rate) / 100;
      await tx.commission.create({
        data: {
          tenantId: actor.tenantId,
          userId: deal.assigneeId,
          dealId: deal.id,
          amount: new Prisma.Decimal(amount.toFixed(2)),
          rate: new Prisma.Decimal(rate.toFixed(2)),
          status: 'PENDING',
        },
      });

      await tx.financialTransaction.create({
        data: {
          tenantId: actor.tenantId,
          type: 'INCOME',
          category: 'VEHICLE_SALE',
          description: `Venda — deal ${deal.id}`,
          amount: deal.salePrice,
          dueDate: new Date(),
          paidAt: new Date(),
          status: 'PAID',
          vehicleId: existing.vehicleId,
          customerId: existing.customerId,
          dealId: deal.id,
        },
      });

      return deal;
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'DEAL_CLOSED_WON',
      entity: 'Deal',
      entityId: id,
      newData: { salePrice: updated.salePrice.toString(), rate },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return updated;
  }

  // ============================================================
  // Helpers
  // ============================================================

  private async resolveCommissionRate(tenantId: string): Promise<number> {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { settings: true },
    });
    const settings = (tenant?.settings as TenantSettings) ?? {};
    const raw = settings.commissionRatePercent;
    const n = typeof raw === 'string' ? Number(raw) : raw;
    if (typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 100) return n;
    return DEFAULT_COMMISSION_RATE_PERCENT;
  }
}

export const dealService = new DealService();
