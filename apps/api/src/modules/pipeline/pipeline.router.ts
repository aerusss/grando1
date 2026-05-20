import type { FastifyInstance, FastifyRequest } from 'fastify';
import { pipelineService } from './pipeline.service.js';
import { moveCardSchema, pipelineQuerySchema } from './pipeline.schema.js';
import { ok } from '../../shared/utils/response.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';

const CAN_MOVE = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SALESPERSON');

function actor(request: FastifyRequest) {
  return {
    userId: request.user.sub,
    tenantId: request.tenantId,
    ip: request.ip,
    ua: request.headers['user-agent'],
  };
}

export async function pipelineRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  // GET /pipeline?mode=leads|deals — board grouped by status/stage
  app.get('/', async (request) => {
    const query = pipelineQuerySchema.parse(request.query);
    const board = await pipelineService.board(request.tenantId, request.user.sub, query);
    return ok(board);
  });

  // POST /pipeline/move — single atomic card move (Kanban drag-and-drop)
  app.post('/move', { preHandler: CAN_MOVE }, async (request) => {
    const body = moveCardSchema.parse(request.body);
    const result = await pipelineService.move(actor(request), body);
    return ok(result, { message: 'Card moved' });
  });
}
