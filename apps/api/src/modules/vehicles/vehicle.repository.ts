import { prisma, Prisma, type Vehicle } from '@autocrm/database';
import type { z } from 'zod';
import type { listVehiclesQuerySchema } from './vehicle.schema.js';

export type ListVehiclesQuery = z.infer<typeof listVehiclesQuerySchema>;

export class VehicleRepository {
  /**
   * Tenant-scoped list with filters, full-text-ish search and pagination.
   * The tenantId is enforced on every read.
   */
  async findManyByTenant(tenantId: string, query: ListVehiclesQuery) {
    const {
      page,
      pageSize,
      search,
      status,
      brand,
      model,
      fuelType,
      transmission,
      minPrice,
      maxPrice,
      minYear,
      maxYear,
      storeId,
      highlighted,
      sortBy,
      sortOrder,
    } = query;

    const where: Prisma.VehicleWhereInput = {
      tenantId,
      deletedAt: null,
      ...(status ? { status } : {}),
      ...(brand ? { brand: { equals: brand, mode: 'insensitive' } } : {}),
      ...(model ? { model: { contains: model, mode: 'insensitive' } } : {}),
      ...(fuelType ? { fuelType } : {}),
      ...(transmission ? { transmission } : {}),
      ...(storeId ? { storeId } : {}),
      ...(highlighted !== undefined ? { isHighlighted: highlighted } : {}),
      ...(minPrice !== undefined || maxPrice !== undefined
        ? {
            salePrice: {
              ...(minPrice !== undefined ? { gte: new Prisma.Decimal(minPrice) } : {}),
              ...(maxPrice !== undefined ? { lte: new Prisma.Decimal(maxPrice) } : {}),
            },
          }
        : {}),
      ...(minYear !== undefined || maxYear !== undefined
        ? {
            year: {
              ...(minYear !== undefined ? { gte: minYear } : {}),
              ...(maxYear !== undefined ? { lte: maxYear } : {}),
            },
          }
        : {}),
      ...(search
        ? {
            OR: [
              { brand: { contains: search, mode: 'insensitive' } },
              { model: { contains: search, mode: 'insensitive' } },
              { version: { contains: search, mode: 'insensitive' } },
              { plate: { contains: search, mode: 'insensitive' } },
              { chassis: { contains: search, mode: 'insensitive' } },
              { color: { contains: search, mode: 'insensitive' } },
            ],
          }
        : {}),
    };

    const skip = (page - 1) * pageSize;

    const [items, total] = await prisma.$transaction([
      prisma.vehicle.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { [sortBy]: sortOrder },
        include: {
          photos: { orderBy: { order: 'asc' }, take: 1 },
          store: { select: { id: true, name: true } },
          _count: { select: { photos: true, leads: true, deals: true } },
        },
      }),
      prisma.vehicle.count({ where }),
    ]);

    return { items, total };
  }

  findById(tenantId: string, id: string) {
    return prisma.vehicle.findFirst({
      where: { id, tenantId, deletedAt: null },
      include: {
        photos: { orderBy: { order: 'asc' } },
        videos: true,
        expenses: { orderBy: { date: 'desc' } },
        maintenances: { orderBy: { createdAt: 'desc' } },
        history: { orderBy: { createdAt: 'desc' }, take: 20 },
        store: true,
      },
    });
  }

  create(data: Prisma.VehicleCreateInput): Promise<Vehicle> {
    return prisma.vehicle.create({ data });
  }

  update(tenantId: string, id: string, data: Prisma.VehicleUpdateInput): Promise<Vehicle> {
    return prisma.vehicle.update({ where: { id, tenantId }, data });
  }

  softDelete(tenantId: string, id: string): Promise<Vehicle> {
    return prisma.vehicle.update({
      where: { id, tenantId },
      data: { deletedAt: new Date() },
    });
  }

  async *streamForExport(tenantId: string, batchSize = 200) {
    let cursor: string | undefined;
    for (;;) {
      const batch = await prisma.vehicle.findMany({
        where: { tenantId, deletedAt: null },
        take: batchSize,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        orderBy: { id: 'asc' },
        include: { expenses: true },
      });
      if (!batch.length) break;
      yield batch;
      cursor = batch[batch.length - 1]!.id;
      if (batch.length < batchSize) break;
    }
  }

  countByStatus(tenantId: string) {
    return prisma.vehicle.groupBy({
      by: ['status'],
      where: { tenantId, deletedAt: null },
      _count: true,
    });
  }

  findStopped(tenantId: string, days: number) {
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    return prisma.vehicle.findMany({
      where: { tenantId, deletedAt: null, status: 'AVAILABLE', entryDate: { lte: cutoff } },
      orderBy: { entryDate: 'asc' },
      include: { photos: { take: 1, orderBy: { order: 'asc' } } },
    });
  }
}

export const vehicleRepository = new VehicleRepository();
