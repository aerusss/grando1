import type { FastifyInstance, FastifyRequest } from 'fastify';
import { leadService } from './lead.service.js';
import {
  assignSchema,
  changeStatusSchema,
  createLeadInteractionSchema,
  createLeadSchema,
  idParamSchema,
  listLeadsQuerySchema,
  rotateWebhookTokenSchema,
  updateLeadSchema,
} from './lead.schema.js';
import { buildPaginationMeta, ok } from '../../shared/utils/response.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';

const CAN_WRITE = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SALESPERSON');
const CAN_REASSIGN = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER');
const CAN_MANAGE_WEBHOOK = requireRole('SUPER_ADMIN', 'ADMIN');

function actor(request: FastifyRequest) {
  return {
    userId: request.user.sub,
    tenantId: request.tenantId,
    ip: request.ip,
    ua: request.headers['user-agent'],
  };
}

export async function leadRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  // GET /leads
  app.get('/', async (request) => {
    const query = listLeadsQuerySchema.parse(request.query);
    const { items, total } = await leadService.list(
      request.tenantId,
      query,
      request.user.sub,
    );
    return ok(items, { meta: buildPaginationMeta(total, query.page, query.pageSize) });
  });

  // GET /leads/stats/by-status — feeds the Kanban column counts
  app.get('/stats/by-status', async (request) => {
    return ok(await leadService.statsByStatus(request.tenantId));
  });

  app.get('/stats/funnel', async (request) => {
    return ok(await leadService.statsFunnel(request.tenantId));
  });

  app.get('/stats/conversion', async (request) => {
    const q = request.query as { from?: string; to?: string };
    const range =
      q.from || q.to
        ? {
            from: q.from ? new Date(q.from) : undefined,
            to: q.to ? new Date(q.to) : undefined,
          }
        : undefined;
    return ok(await leadService.statsConversion(request.tenantId, range));
  });

  // GET /leads/:id
  app.get('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await leadService.getById(request.tenantId, id));
  });

  // GET /leads/:id/interactions — customer-backed interaction timeline
  app.get('/:id/interactions', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await leadService.listInteractions(request.tenantId, id));
  });

  // GET /leads/:id/timeline — interactions + audit trail normalized for UI/AI
  app.get('/:id/timeline', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await leadService.timeline(request.tenantId, id));
  });

  // POST /leads
  app.post('/', { preHandler: CAN_WRITE }, async (request, reply) => {
    const body = createLeadSchema.parse(request.body);
    const lead = await leadService.create(actor(request), body);
    return reply.code(201).send(ok(lead, { message: 'Lead created' }));
  });

  // PUT /leads/:id
  app.put('/:id', { preHandler: CAN_WRITE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const body = updateLeadSchema.parse(request.body);
    const lead = await leadService.update(actor(request), id, body);
    return ok(lead, { message: 'Lead updated' });
  });

  // POST /leads/:id/interactions
  app.post('/:id/interactions', { preHandler: CAN_WRITE }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = createLeadInteractionSchema.parse(request.body);
    const interaction = await leadService.addInteraction(actor(request), id, body);
    return reply.code(201).send(ok(interaction, { message: 'Interaction recorded' }));
  });

  // PATCH /leads/:id/status
  app.patch('/:id/status', { preHandler: CAN_WRITE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const { status, reason } = changeStatusSchema.parse(request.body);
    const lead = await leadService.changeStatus(actor(request), id, status, reason);
    return ok(lead, { message: `Lead moved to ${status}` });
  });

  // PATCH /leads/:id/assign
  app.patch('/:id/assign', { preHandler: CAN_REASSIGN }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const { assigneeId } = assignSchema.parse(request.body);
    const lead = await leadService.assign(actor(request), id, assigneeId);
    return ok(lead, { message: assigneeId ? 'Lead reassigned' : 'Lead unassigned' });
  });

  // DELETE /leads/:id — soft delete (archive)
  app.delete('/:id', { preHandler: CAN_REASSIGN }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    await leadService.archive(actor(request), id);
    return reply.code(204).send();
  });

  // POST /leads/:id/score — Claude structured lead scoring
  app.post('/:id/score', { preHandler: CAN_WRITE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const { aiService } = await import('../ai/ai.service.js');
    return ok(await aiService.scoreLead(request.tenantId, id));
  });

  // GET /leads/webhook-config — integration URLs (no secret)
  app.get('/webhook-config', { preHandler: CAN_MANAGE_WEBHOOK }, async (request) => {
    return ok(await leadService.getWebhookConfig(request.tenantId));
  });

  // POST /leads/webhook-token — rotate the public webhook bearer
  app.post('/webhook-token', { preHandler: CAN_MANAGE_WEBHOOK }, async (request) => {
    const body = rotateWebhookTokenSchema.parse(request.body ?? {});
    const result = await leadService.rotateWebhookToken(actor(request), body.label);
    return ok(result, {
      message: 'New webhook token issued. Store it now — it will not be shown again.',
    });
  });
}
