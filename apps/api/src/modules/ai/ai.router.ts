import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { aiService } from './ai.service.js';
import { ok } from '../../shared/utils/response.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { BadRequestError } from '../../shared/errors/index.js';

const idParam = z.object({ id: z.string().cuid() });
const CAN_USE_AI = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SALESPERSON');

export async function aiRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  app.post('/leads/:id/summary', { preHandler: CAN_USE_AI }, async (request) => {
    const { id } = idParam.parse(request.params);
    return ok(await aiService.summarizeLead(request.tenantId, id));
  });

  app.post('/leads/:id/next-best-action', { preHandler: CAN_USE_AI }, async (request) => {
    const { id } = idParam.parse(request.params);
    return ok(await aiService.nextBestAction(request.tenantId, id));
  });

  app.post('/leads/:id/score', { preHandler: CAN_USE_AI }, async (request) => {
    const { id } = idParam.parse(request.params);
    return ok(await aiService.scoreLead(request.tenantId, id));
  });

  app.post('/vehicles/:id/suggest-price', { preHandler: CAN_USE_AI }, async (request) => {
    const { id } = idParam.parse(request.params);
    return ok(await aiService.suggestVehiclePrice(request.tenantId, id));
  });

  app.get('/insights', { preHandler: CAN_USE_AI }, async (request) => {
    return ok(await aiService.businessInsights(request.tenantId));
  });

  app.post('/vehicles/:id/generate-description', { preHandler: CAN_USE_AI }, async (request, reply) => {
    const { id } = idParam.parse(request.params);
    try {
      const result = await aiService.streamVehicleDescription(request.tenantId, id);
      reply.header('Content-Type', 'text/plain; charset=utf-8');
      reply.header('Transfer-Encoding', 'chunked');
      return reply.send(result.textStream);
    } catch (err) {
      if ((err as Error).message.includes('ANTHROPIC_API_KEY')) {
        throw new BadRequestError(
          'AI features require ANTHROPIC_API_KEY',
          'AI_NOT_CONFIGURED',
        );
      }
      throw err;
    }
  });
}
