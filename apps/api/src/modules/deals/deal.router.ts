import type { FastifyInstance, FastifyRequest } from 'fastify';
import { dealService } from './deal.service.js';
import {
  closeDealSchema,
  createDealSchema,
  idParamSchema,
  listDealsQuerySchema,
  moveDealStageSchema,
  updateDealSchema,
} from './deal.schema.js';
import { buildPaginationMeta, ok } from '../../shared/utils/response.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';

const CAN_WRITE = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SALESPERSON');
const CAN_CLOSE = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER');

function actor(request: FastifyRequest) {
  return {
    userId: request.user.sub,
    tenantId: request.tenantId,
    ip: request.ip,
    ua: request.headers['user-agent'],
  };
}

export async function dealRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  app.get('/', async (request) => {
    const query = listDealsQuerySchema.parse(request.query);
    const { items, total } = await dealService.list(
      request.tenantId,
      query,
      request.user.sub,
    );
    return ok(items, { meta: buildPaginationMeta(total, query.page, query.pageSize) });
  });

  app.get('/stats/by-stage', async (request) => {
    return ok(await dealService.statsByStage(request.tenantId));
  });

  app.get('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await dealService.getById(request.tenantId, id));
  });

  app.post('/', { preHandler: CAN_WRITE }, async (request, reply) => {
    const body = createDealSchema.parse(request.body);
    const deal = await dealService.createFromLead(actor(request), body);
    return reply.code(201).send(ok(deal, { message: 'Deal created' }));
  });

  app.put('/:id', { preHandler: CAN_WRITE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const body = updateDealSchema.parse(request.body);
    const deal = await dealService.update(actor(request), id, body);
    return ok(deal, { message: 'Deal updated' });
  });

  app.patch('/:id/stage', { preHandler: CAN_WRITE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const { stage, reason } = moveDealStageSchema.parse(request.body);
    const deal = await dealService.moveStage(actor(request), id, stage, reason);
    return ok(deal, { message: `Deal moved to ${stage}` });
  });

  app.post('/:id/close', { preHandler: CAN_CLOSE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const body = closeDealSchema.parse(request.body);
    const deal = await dealService.close(actor(request), id, body);
    return ok(deal, { message: `Deal ${body.outcome.toLowerCase()}` });
  });
}
