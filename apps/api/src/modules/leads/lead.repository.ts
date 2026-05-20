import { Prisma, prisma, type Lead, type LeadStatus } from '@autocrm/database';
import type { LeadListFilters } from './lead.types.js';

/** Standard relations included on read endpoints. Kept lean to avoid N+1. */
const leadInclude = {
  assignee: { select: { id: true, name: true, email: true, role: true } },
  store: { select: { id: true, name: true } },
  vehicle: {
    select: {
      id: true,
      brand: true,
      model: true,
      year: true,
      salePrice: true,
      status: true,
    },
  },
  customer: { select: { id: true, name: true, phone: true, email: true } },
} satisfies Prisma.LeadInclude;

export class LeadRepository {
  async findManyByTenant(
    tenantId: string,
    filters: LeadListFilters,
    actorUserId: string,
  ) {
    const {
      page,
      pageSize,
      search,
      status,
      source,
      assigneeId,
      vehicleId,
      storeId,
      archived,
      createdFrom,
      createdTo,
      sortBy,
      sortOrder,
    } = filters;

    // `assigneeId` accepts the sentinels "me" / "unassigned" — resolved here
    // so callers do not need to know the actor.
    let assigneeFilter: Prisma.LeadWhereInput['assigneeId'];
    if (assigneeId === 'unassigned') assigneeFilter = null;
    else if (assigneeId === 'me') assigneeFilter = actorUserId;
    else if (typeof assigneeId === 'string') assigneeFilter = assigneeId;

    const where: Prisma.LeadWhereInput = {
      tenantId,
      ...(status ? { status } : {}),
      ...(source ? { source } : {}),
      ...(assigneeFilter !== undefined ? { assigneeId: assigneeFilter } : {}),
      ...(vehicleId ? { vehicleId } : {}),
      ...(storeId ? { storeId } : {}),
      ...(archived !== undefined ? { isArchived: archived } : { isArchived: false }),
      ...(createdFrom || createdTo
        ? {
            createdAt: {
              ...(createdFrom ? { gte: createdFrom } : {}),
              ...(createdTo ? { lte: createdTo } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { name: { contains: search, mode: 'insensitive' } },
              { email: { contains: search, mode: 'insensitive' } },
              { phone: { contains: search, mode: 'insensitive' } },
              { interest: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (page - 1) * pageSize;

    const [items, total] = await prisma.$transaction([
      prisma.lead.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { [sortBy]: sortOrder },
        include: leadInclude,
      }),
      prisma.lead.count({ where }),
    ]);

    return { items, total };
  }

  findById(tenantId: string, id: string) {
    return prisma.lead.findFirst({
      where: { id, tenantId },
      include: leadInclude,
    });
  }

  create(data: Prisma.LeadUncheckedCreateInput): Promise<Lead> {
    return prisma.lead.create({ data });
  }

  update(tenantId: string, id: string, data: Prisma.LeadUpdateInput): Promise<Lead> {
    return prisma.lead.update({ where: { id, tenantId }, data });
  }

  delete(tenantId: string, id: string): Promise<Lead> {
    return prisma.lead.delete({ where: { id, tenantId } });
  }

  countByStatus(tenantId: string) {
    return prisma.lead.groupBy({
      by: ['status'],
      where: { tenantId, isArchived: false },
      _count: true,
    });
  }

  /**
   * Round-robin pick: return the next active salesperson, preferring the one
   * who got the FEWEST open leads in the trailing 30 days. Falls back to the
   * least-recently-assigned user. Returns null if no salesperson exists.
   */
  async pickRoundRobinAssignee(tenantId: string, storeId?: string | null): Promise<string | null> {
    const candidates = await prisma.user.findMany({
      where: {
        tenantId,
        isActive: true,
        role: { in: ['SALESPERSON', 'MANAGER'] },
        ...(storeId ? { OR: [{ storeId }, { storeId: null }] } : {}),
      },
      select: {
        id: true,
        _count: {
          select: {
            assignedLeads: {
              where: {
                tenantId,
                isArchived: false,
                status: { notIn: ['WON', 'LOST', 'ARCHIVED'] },
              },
            },
          },
        },
      },
    });

    if (!candidates.length) return null;

    // Sort by open-lead count ascending, then by user id (stable tie-break).
    candidates.sort((a, b) => {
      const ca = a._count.assignedLeads;
      const cb = b._count.assignedLeads;
      if (ca !== cb) return ca - cb;
      return a.id.localeCompare(b.id);
    });
    return candidates[0].id;
  }

  /**
   * Soft duplicate detection for webhook ingestion: looks for an open lead
   * with the same normalized phone (and optionally vehicleId) created within
   * the last `windowMinutes`. Used to avoid creating duplicate leads when a
   * prospect submits the same form twice in a short window.
   */
  findRecentDuplicate(
    tenantId: string,
    phone: string,
    vehicleId: string | undefined,
    windowMinutes = 60 * 24,
  ) {
    const cutoff = new Date(Date.now() - windowMinutes * 60 * 1000);
    return prisma.lead.findFirst({
      where: {
        tenantId,
        phone,
        isArchived: false,
        createdAt: { gte: cutoff },
        status: { notIn: ['WON', 'LOST', 'ARCHIVED'] },
        ...(vehicleId ? { vehicleId } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  /** Bulk transition — used by the upcoming archive sweeper job. */
  bulkSetStatus(tenantId: string, ids: string[], status: LeadStatus) {
    return prisma.lead.updateMany({
      where: { tenantId, id: { in: ids } },
      data: { status },
    });
  }
}

export const leadRepository = new LeadRepository();
