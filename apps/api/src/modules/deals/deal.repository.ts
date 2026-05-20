import { Prisma, prisma, type Deal } from '@autocrm/database';
import type { z } from 'zod';
import type { listDealsQuerySchema } from './deal.schema.js';

type ListQuery = z.infer<typeof listDealsQuerySchema>;

const dealInclude = {
  lead: { select: { id: true, name: true, source: true, status: true } },
  customer: { select: { id: true, name: true, phone: true, email: true } },
  vehicle: {
    select: {
      id: true,
      brand: true,
      model: true,
      year: true,
      plate: true,
      salePrice: true,
      purchasePrice: true,
    },
  },
  assignee: { select: { id: true, name: true, email: true, role: true } },
  commission: true,
} satisfies Prisma.DealInclude;

export class DealRepository {
  async findManyByTenant(tenantId: string, query: ListQuery, actorUserId: string) {
    const {
      page,
      pageSize,
      search,
      stage,
      assigneeId,
      customerId,
      vehicleId,
      createdFrom,
      createdTo,
      sortBy,
      sortOrder,
    } = query;

    let assigneeFilter: Prisma.DealWhereInput['assigneeId'];
    if (assigneeId === 'unassigned') assigneeFilter = undefined; // deals always have an assignee
    else if (assigneeId === 'me') assigneeFilter = actorUserId;
    else if (typeof assigneeId === 'string') assigneeFilter = assigneeId;

    const where: Prisma.DealWhereInput = {
      tenantId,
      ...(stage ? { stage } : {}),
      ...(assigneeFilter !== undefined ? { assigneeId: assigneeFilter } : {}),
      ...(customerId ? { customerId } : {}),
      ...(vehicleId ? { vehicleId } : {}),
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
              { customer: { name: { contains: search, mode: 'insensitive' } } },
              { customer: { phone: { contains: search } } },
              { vehicle: { plate: { contains: search, mode: 'insensitive' } } },
              { vehicle: { model: { contains: search, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };

    const skip = (page - 1) * pageSize;
    const [items, total] = await prisma.$transaction([
      prisma.deal.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { [sortBy]: sortOrder },
        include: dealInclude,
      }),
      prisma.deal.count({ where }),
    ]);
    return { items, total };
  }

  findById(tenantId: string, id: string) {
    return prisma.deal.findFirst({
      where: { id, tenantId },
      include: dealInclude,
    });
  }

  findByLeadId(tenantId: string, leadId: string) {
    return prisma.deal.findFirst({
      where: { leadId, tenantId },
      include: dealInclude,
    });
  }

  create(data: Prisma.DealUncheckedCreateInput): Promise<Deal> {
    return prisma.deal.create({ data });
  }

  update(tenantId: string, id: string, data: Prisma.DealUncheckedUpdateInput): Promise<Deal> {
    return prisma.deal.update({ where: { id, tenantId }, data });
  }

  countByStage(tenantId: string) {
    return prisma.deal.groupBy({
      by: ['stage'],
      where: { tenantId },
      _count: true,
    });
  }
}

export const dealRepository = new DealRepository();
