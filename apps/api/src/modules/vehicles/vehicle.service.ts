import { Prisma, prisma, type Vehicle, type VehiclePhoto } from '@autocrm/database';
import type { z } from 'zod';
import sharp from 'sharp';
import { vehicleRepository, type ListVehiclesQuery } from './vehicle.repository.js';
import {
  type createVehicleSchema,
  type updateVehicleSchema,
  type createExpenseSchema,
  type createMaintenanceSchema,
} from './vehicle.schema.js';
import { NotFoundError } from '../../shared/errors/index.js';
import { audit } from '../../shared/utils/audit.js';
import { getStorage } from '../../shared/utils/storage.js';
import { fetchFipePrice } from '../../config/fipe.js';
import { ConflictError } from '../../shared/errors/index.js';
import { Readable } from 'node:stream';

type CreateInput = z.infer<typeof createVehicleSchema>;
type UpdateInput = z.infer<typeof updateVehicleSchema>;
type ExpenseInput = z.infer<typeof createExpenseSchema>;
type MaintenanceInput = z.infer<typeof createMaintenanceSchema>;

interface ActorContext {
  userId: string;
  tenantId: string;
  ip?: string;
  ua?: string;
}

interface PaginatedVehicles {
  items: Awaited<ReturnType<typeof vehicleRepository.findManyByTenant>>['items'];
  total: number;
}

export class VehicleService {
  async list(tenantId: string, query: ListVehiclesQuery): Promise<PaginatedVehicles> {
    return vehicleRepository.findManyByTenant(tenantId, query);
  }

  async getById(tenantId: string, id: string) {
    const vehicle = await vehicleRepository.findById(tenantId, id);
    if (!vehicle) throw new NotFoundError('Vehicle');
    // increment view counter best-effort
    prisma.vehicle.update({ where: { id }, data: { views: { increment: 1 } } }).catch(() => undefined);
    return vehicle;
  }

  async create(actor: ActorContext, input: CreateInput): Promise<Vehicle> {
    const margin = this.calculateMargin(Number(input.purchasePrice), Number(input.salePrice), 0);

    const created = await vehicleRepository.create({
      tenant: { connect: { id: actor.tenantId } },
      ...(input.storeId ? { store: { connect: { id: input.storeId } } } : {}),
      brand: input.brand,
      model: input.model,
      year: input.year,
      version: input.version,
      plate: input.plate,
      chassis: input.chassis,
      color: input.color,
      mileage: input.mileage,
      fuelType: input.fuelType,
      transmission: input.transmission,
      purchasePrice: new Prisma.Decimal(input.purchasePrice),
      salePrice: new Prisma.Decimal(input.salePrice),
      margin: new Prisma.Decimal(margin),
      fipeCode: input.fipeCode,
      ...(input.fipePrice ? { fipePrice: new Prisma.Decimal(input.fipePrice) } : {}),
      description: input.description,
      doors: input.doors,
      seats: input.seats,
      engineSize: input.engineSize,
      features: input.features ?? [],
      isHighlighted: input.isHighlighted ?? false,
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'VEHICLE_CREATED',
      entity: 'Vehicle',
      entityId: created.id,
      newData: { brand: created.brand, model: created.model, year: created.year },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    void fetchFipePrice(input.brand, input.model, input.year, input.fuelType).then((fipe) => {
      if (!fipe) return;
      prisma.vehicle
        .update({
          where: { id: created.id },
          data: {
            fipeCode: fipe.fipeCode,
            fipePrice: new Prisma.Decimal(fipe.price.toFixed(2)),
          },
        })
        .catch(() => undefined);
    });

    return created;
  }

  async update(actor: ActorContext, id: string, input: UpdateInput) {
    const existing = await vehicleRepository.findById(actor.tenantId, id);
    if (!existing) throw new NotFoundError('Vehicle');

    const data: Prisma.VehicleUpdateInput = {};
    const changes: Array<{ field: string; oldValue: string | null; newValue: string | null }> = [];

    const trackChange = (field: keyof Vehicle, oldVal: unknown, newVal: unknown) => {
      if (newVal === undefined) return;
      const oldStr = oldVal === null || oldVal === undefined ? null : String(oldVal);
      const newStr = newVal === null ? null : String(newVal);
      if (oldStr !== newStr) {
        changes.push({ field: String(field), oldValue: oldStr, newValue: newStr });
      }
    };

    for (const k of Object.keys(input) as Array<keyof UpdateInput>) {
      const v = input[k];
      if (v === undefined) continue;
      switch (k) {
        case 'purchasePrice':
        case 'salePrice':
        case 'fipePrice':
          data[k] = new Prisma.Decimal(v as string);
          trackChange(k, existing[k]?.toString(), v);
          break;
        case 'storeId':
          if (v) data.store = { connect: { id: v as string } };
          else data.store = { disconnect: true };
          break;
        case 'features':
          data.features = v as string[];
          break;
        default:
          // @ts-expect-error dynamic mapping
          data[k] = v;
          trackChange(k as keyof Vehicle, existing[k as keyof typeof existing], v);
      }
    }

    // Recalculate margin if prices changed
    if (input.purchasePrice !== undefined || input.salePrice !== undefined) {
      const expensesSum = await this.sumExpenses(id);
      const purchase = Number(input.purchasePrice ?? existing.purchasePrice);
      const sale = Number(input.salePrice ?? existing.salePrice);
      data.margin = new Prisma.Decimal(this.calculateMargin(purchase, sale, expensesSum));
    }

    const updated = await vehicleRepository.update(actor.tenantId, id, data);

    if (changes.length) {
      await prisma.vehicleHistory.createMany({
        data: changes.map((c) => ({ ...c, vehicleId: id, changedBy: actor.userId })),
      });
    }

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'VEHICLE_UPDATED',
      entity: 'Vehicle',
      entityId: id,
      oldData: changes.reduce<Record<string, unknown>>((acc, c) => {
        acc[c.field] = c.oldValue;
        return acc;
      }, {}),
      newData: changes.reduce<Record<string, unknown>>((acc, c) => {
        acc[c.field] = c.newValue;
        return acc;
      }, {}),
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return updated;
  }

  async delete(actor: ActorContext, id: string): Promise<void> {
    const existing = await vehicleRepository.findById(actor.tenantId, id);
    if (!existing) throw new NotFoundError('Vehicle');

    const activeLead = await prisma.lead.count({
      where: {
        tenantId: actor.tenantId,
        vehicleId: id,
        isArchived: false,
        status: { notIn: ['WON', 'LOST', 'ARCHIVED'] },
      },
    });
    const activeDeal = await prisma.deal.count({
      where: {
        tenantId: actor.tenantId,
        vehicleId: id,
        stage: { notIn: ['WON', 'LOST'] },
      },
    });
    if (activeLead > 0 || activeDeal > 0) {
      throw new ConflictError('Vehicle has active lead or deal', 'VEHICLE_IN_USE');
    }

    await vehicleRepository.softDelete(actor.tenantId, id);

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'VEHICLE_DELETED',
      entity: 'Vehicle',
      entityId: id,
      oldData: { brand: existing.brand, model: existing.model },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });
  }

  // ---------- Photos ----------
  async addPhotos(
    actor: ActorContext,
    vehicleId: string,
    files: Array<{ buffer: Buffer; filename: string; mimeType: string }>,
  ): Promise<VehiclePhoto[]> {
    const vehicle = await vehicleRepository.findById(actor.tenantId, vehicleId);
    if (!vehicle) throw new NotFoundError('Vehicle');

    const storage = getStorage();
    const startOrder = vehicle.photos.length;
    const created: VehiclePhoto[] = [];

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      // Generate optimized JPEG + thumbnail using sharp
      const optimized = await sharp(file.buffer)
        .rotate()
        .resize({ width: 1920, height: 1280, fit: 'inside', withoutEnlargement: true })
        .jpeg({ quality: 85, progressive: true })
        .toBuffer();

      const thumb = await sharp(file.buffer)
        .rotate()
        .resize({ width: 400, height: 300, fit: 'cover' })
        .jpeg({ quality: 80 })
        .toBuffer();

      const fullUpload = await storage.upload(optimized, {
        filename: file.filename.replace(/\.[^.]+$/, '.jpg'),
        mimeType: 'image/jpeg',
        folder: `tenants/${actor.tenantId}/vehicles/${vehicleId}/photos`,
        size: optimized.length,
      });

      const thumbUpload = await storage.upload(thumb, {
        filename: 'thumb.jpg',
        mimeType: 'image/jpeg',
        folder: `tenants/${actor.tenantId}/vehicles/${vehicleId}/thumbs`,
        size: thumb.length,
      });

      const photo = await prisma.vehiclePhoto.create({
        data: {
          vehicleId,
          url: fullUpload.url,
          thumbnailUrl: thumbUpload.url,
          order: startOrder + i,
          isCover: startOrder === 0 && i === 0,
        },
      });
      created.push(photo);
    }

    return created;
  }

  async removePhoto(actor: ActorContext, vehicleId: string, photoId: string): Promise<void> {
    const photo = await prisma.vehiclePhoto.findFirst({
      where: { id: photoId, vehicle: { id: vehicleId, tenantId: actor.tenantId } },
    });
    if (!photo) throw new NotFoundError('Photo');

    const storage = getStorage();
    try {
      const key = new URL(photo.url).pathname.replace(/^\/(uploads\/)?/, '');
      await storage.delete(key);
      if (photo.thumbnailUrl) {
        const tkey = new URL(photo.thumbnailUrl).pathname.replace(/^\/(uploads\/)?/, '');
        await storage.delete(tkey);
      }
    } catch {
      // best-effort
    }

    await prisma.vehiclePhoto.delete({ where: { id: photoId } });
  }

  // ---------- Expenses ----------
  async addExpense(actor: ActorContext, vehicleId: string, input: ExpenseInput) {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId: actor.tenantId },
    });
    if (!vehicle) throw new NotFoundError('Vehicle');

    const expense = await prisma.vehicleExpense.create({
      data: {
        vehicleId,
        tenantId: actor.tenantId,
        description: input.description,
        amount: new Prisma.Decimal(input.amount),
        category: input.category,
        date: input.date,
        receipt: input.receipt,
      },
    });

    // Recompute margin
    const totalExpenses = await this.sumExpenses(vehicleId);
    const margin = this.calculateMargin(
      Number(vehicle.purchasePrice),
      Number(vehicle.salePrice),
      totalExpenses,
    );
    await prisma.vehicle.update({
      where: { id: vehicleId },
      data: { margin: new Prisma.Decimal(margin) },
    });

    return expense;
  }

  // ---------- Maintenances ----------
  async addMaintenance(actor: ActorContext, vehicleId: string, input: MaintenanceInput) {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId: actor.tenantId },
    });
    if (!vehicle) throw new NotFoundError('Vehicle');

    return prisma.maintenance.create({
      data: {
        vehicleId,
        description: input.description,
        status: input.status,
        cost: input.cost ? new Prisma.Decimal(input.cost) : null,
        scheduledAt: input.scheduledAt,
        notes: input.notes,
        completedAt: input.status === 'COMPLETED' ? new Date() : null,
      },
    });
  }

  // ---------- History ----------
  async getHistory(tenantId: string, vehicleId: string) {
    const exists = await prisma.vehicle.findFirst({ where: { id: vehicleId, tenantId } });
    if (!exists) throw new NotFoundError('Vehicle');
    return prisma.vehicleHistory.findMany({
      where: { vehicleId },
      orderBy: { createdAt: 'desc' },
    });
  }

  // ---------- Profit ----------
  async profit(tenantId: string, vehicleId: string) {
    const vehicle = await prisma.vehicle.findFirst({
      where: { id: vehicleId, tenantId },
      include: { expenses: true, deals: true },
    });
    if (!vehicle) throw new NotFoundError('Vehicle');

    const purchasePrice = Number(vehicle.purchasePrice);
    const salePrice = Number(vehicle.salePrice);
    const expensesTotal = vehicle.expenses.reduce((sum, e) => sum + Number(e.amount), 0);
    const totalCost = purchasePrice + expensesTotal;
    const grossProfit = salePrice - totalCost;
    const marginPercent = totalCost > 0 ? (grossProfit / totalCost) * 100 : 0;

    return {
      vehicleId,
      purchasePrice,
      expensesTotal,
      totalCost,
      salePrice,
      grossProfit,
      marginPercent: Number(marginPercent.toFixed(2)),
      expensesCount: vehicle.expenses.length,
    };
  }

  // ---------- Stats ----------
  async stoppedAlerts(tenantId: string, days = 30) {
    return vehicleRepository.findStopped(tenantId, days);
  }

  exportCsvStream(tenantId: string): Readable {
    const header =
      'id,brand,model,year,status,salePrice,purchasePrice,margin,fipePrice,mileage,daysInStock,netProfit\n';
    let headerSent = false;

    async function* generator() {
      if (!headerSent) {
        headerSent = true;
        yield header;
      }
      for await (const batch of vehicleRepository.streamForExport(tenantId)) {
        for (const v of batch) {
          const expenses = v.expenses.reduce((s, e) => s + Number(e.amount), 0);
          const net = Number(v.salePrice) - Number(v.purchasePrice) - expenses;
          const row = [
            v.id,
            v.brand,
            v.model,
            v.year,
            v.status,
            Number(v.salePrice),
            Number(v.purchasePrice),
            v.margin ?? '',
            v.fipePrice ? Number(v.fipePrice) : '',
            v.mileage,
            v.daysInStock,
            net.toFixed(2),
          ]
            .map((c) => `"${String(c).replace(/"/g, '""')}"`)
            .join(',');
          yield `${row}\n`;
        }
      }
    }

    return Readable.from(generator());
  }

  async turnoverStats(tenantId: string) {
    const counts = await vehicleRepository.countByStatus(tenantId);

    const avg = await prisma.$queryRaw<Array<{ avg: number | null }>>`
      SELECT AVG(EXTRACT(EPOCH FROM (sale_date - entry_date)) / 86400)::float AS avg
      FROM vehicles
      WHERE tenant_id = ${tenantId} AND status = 'SOLD' AND sale_date IS NOT NULL
    `;

    return {
      byStatus: counts.map((c) => ({ status: c.status, count: c._count })),
      averageDaysToSell: avg[0]?.avg ?? null,
    };
  }

  // ---------- Helpers ----------
  private calculateMargin(purchasePrice: number, salePrice: number, expenses: number): number {
    if (purchasePrice <= 0) return 0;
    const margin = ((salePrice - purchasePrice - expenses) / purchasePrice) * 100;
    return Number(margin.toFixed(2));
  }

  private async sumExpenses(vehicleId: string): Promise<number> {
    const agg = await prisma.vehicleExpense.aggregate({
      where: { vehicleId },
      _sum: { amount: true },
    });
    return Number(agg._sum.amount ?? 0);
  }
}

export const vehicleService = new VehicleService();
