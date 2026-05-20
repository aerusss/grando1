import type { FastifyInstance, FastifyRequest } from 'fastify';
import { vehicleService } from './vehicle.service.js';
import {
  createVehicleSchema,
  updateVehicleSchema,
  listVehiclesQuerySchema,
  createExpenseSchema,
  createMaintenanceSchema,
  idParamSchema,
  photoIdParamSchema,
} from './vehicle.schema.js';
import { ok, buildPaginationMeta } from '../../shared/utils/response.js';
import { BadRequestError } from '../../shared/errors/index.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';

const CAN_WRITE = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SALESPERSON');
const CAN_DELETE = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER');

function actor(request: FastifyRequest) {
  return {
    userId: request.user.sub,
    tenantId: request.tenantId,
    ip: request.ip,
    ua: request.headers['user-agent'],
  };
}

export async function vehicleRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  // GET /vehicles
  app.get('/', async (request) => {
    const query = listVehiclesQuerySchema.parse(request.query);
    const { items, total } = await vehicleService.list(request.tenantId, query);
    return ok(items, { meta: buildPaginationMeta(total, query.page, query.pageSize) });
  });

  // GET /vehicles/alerts/stopped
  app.get('/alerts/stopped', async (request) => {
    const days = Number((request.query as { days?: string }).days ?? 30);
    const items = await vehicleService.stoppedAlerts(request.tenantId, days);
    return ok(items, { message: `Vehicles stopped for ${days}+ days` });
  });

  // GET /vehicles/stats/turnover
  app.get('/stats/turnover', async (request) => {
    return ok(await vehicleService.turnoverStats(request.tenantId));
  });

  app.get('/export', async (request, reply) => {
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', 'attachment; filename="vehicles.csv"');
    return reply.send(vehicleService.exportCsvStream(request.tenantId));
  });

  // GET /vehicles/:id
  app.get('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await vehicleService.getById(request.tenantId, id));
  });

  // POST /vehicles
  app.post('/', { preHandler: CAN_WRITE }, async (request, reply) => {
    const body = createVehicleSchema.parse(request.body);
    const vehicle = await vehicleService.create(actor(request), body);
    return reply.code(201).send(ok(vehicle, { message: 'Vehicle created' }));
  });

  // PUT /vehicles/:id
  app.put('/:id', { preHandler: CAN_WRITE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const body = updateVehicleSchema.parse(request.body);
    return ok(await vehicleService.update(actor(request), id, body), {
      message: 'Vehicle updated',
    });
  });

  // DELETE /vehicles/:id
  app.delete('/:id', { preHandler: CAN_DELETE }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    await vehicleService.delete(actor(request), id);
    return reply.code(204).send();
  });

  // POST /vehicles/:id/photos
  app.post('/:id/photos', { preHandler: CAN_WRITE }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    if (!request.isMultipart()) throw new BadRequestError('multipart/form-data required');

    const files: Array<{ buffer: Buffer; filename: string; mimeType: string }> = [];
    for await (const part of request.files()) {
      if (!part.mimetype.startsWith('image/')) {
        throw new BadRequestError(`File ${part.filename} is not an image`);
      }
      const buffer = await part.toBuffer();
      files.push({ buffer, filename: part.filename, mimeType: part.mimetype });
    }

    if (!files.length) throw new BadRequestError('No files uploaded');
    if (files.length > 20) throw new BadRequestError('Max 20 photos per request');

    const photos = await vehicleService.addPhotos(actor(request), id, files);
    return reply.code(201).send(ok(photos, { message: `${photos.length} photo(s) uploaded` }));
  });

  // DELETE /vehicles/:id/photos/:photoId
  app.delete('/:id/photos/:photoId', { preHandler: CAN_WRITE }, async (request, reply) => {
    const { id, photoId } = photoIdParamSchema.parse(request.params);
    await vehicleService.removePhoto(actor(request), id, photoId);
    return reply.code(204).send();
  });

  // POST /vehicles/:id/expenses
  app.post('/:id/expenses', { preHandler: requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'FINANCIAL') }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = createExpenseSchema.parse(request.body);
    const expense = await vehicleService.addExpense(actor(request), id, body);
    return reply.code(201).send(ok(expense));
  });

  // POST /vehicles/:id/maintenance
  app.post('/:id/maintenance', { preHandler: CAN_WRITE }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = createMaintenanceSchema.parse(request.body);
    const maint = await vehicleService.addMaintenance(actor(request), id, body);
    return reply.code(201).send(ok(maint));
  });

  // GET /vehicles/:id/history
  app.get('/:id/history', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await vehicleService.getHistory(request.tenantId, id));
  });

  // GET /vehicles/:id/profit
  app.get(
    '/:id/profit',
    { preHandler: requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'FINANCIAL') },
    async (request) => {
      const { id } = idParamSchema.parse(request.params);
      return ok(await vehicleService.profit(request.tenantId, id));
    },
  );

  app.post('/:id/generate-description', { preHandler: CAN_WRITE }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const { aiService } = await import('../ai/ai.service.js');
    const result = await aiService.streamVehicleDescription(request.tenantId, id);
    reply.header('Content-Type', 'text/plain; charset=utf-8');
    return reply.send(result.textStream);
  });

  app.post('/:id/suggest-price', { preHandler: CAN_WRITE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const { aiService } = await import('../ai/ai.service.js');
    return ok(await aiService.suggestVehiclePrice(request.tenantId, id));
  });
}
