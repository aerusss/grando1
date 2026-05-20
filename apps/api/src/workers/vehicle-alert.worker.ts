import { prisma } from '@autocrm/database';
import { dispatchAutomationEvent } from '../modules/automations/automation-dispatcher.js';
import { logger } from '../shared/utils/logger.js';

export async function runVehicleAlertSweep(): Promise<void> {
  const tenants = await prisma.tenant.findMany({ where: { isActive: true }, select: { id: true } });

  for (const tenant of tenants) {
    const stopped = await prisma.vehicle.findMany({
      where: { tenantId: tenant.id, status: 'AVAILABLE', daysInStock: { gte: 30 } },
      select: { id: true, brand: true, model: true, daysInStock: true },
    });

    await prisma.vehicle.updateMany({
      where: { tenantId: tenant.id, status: 'AVAILABLE' },
      data: { daysInStock: { increment: 1 } },
    });

    for (const v of stopped) {
      await dispatchAutomationEvent(tenant.id, 'VEHICLE_DAYS_IN_STOCK', {
        entityId: v.id,
        entityType: 'Vehicle',
        vehicle: v,
      });
    }

    logger.info('vehicle alert sweep', { tenantId: tenant.id, stopped: stopped.length });
  }
}
