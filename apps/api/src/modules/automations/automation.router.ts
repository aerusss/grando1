import type { FastifyInstance } from 'fastify';
import { env } from '@autocrm/config';
import { automationService } from './automation.service.js';
import { listAutomationTemplates, loadAutomationTemplate } from './automation-templates.js';
import { NotFoundError } from '../../shared/errors/index.js';
import { createAutomationSchema, idParamSchema, internalTriggerSchema } from './automation.schema.js';
import { ok } from '../../shared/utils/response.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { UnauthorizedError } from '../../shared/errors/index.js';

const ADMIN = requireRole('SUPER_ADMIN', 'ADMIN');

export async function automationRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  app.get('/templates', async () => {
    return ok(listAutomationTemplates());
  });

  app.post('/from-template', { preHandler: ADMIN }, async (request, reply) => {
    const body = request.body as { templateId: string; name: string };
    const template = loadAutomationTemplate(body.templateId);
    if (!template) throw new NotFoundError('Template');
    const row = await automationService.create(request.tenantId, {
      name: body.name,
      trigger: 'NEW_LEAD',
      isActive: false,
    });
    return reply.code(201).send(ok({ automation: row, templateLoaded: body.templateId }));
  });

  app.get('/', async (request) => {
    return ok(await automationService.list(request.tenantId));
  });

  app.post('/', { preHandler: ADMIN }, async (request, reply) => {
    const body = createAutomationSchema.parse(request.body);
    const row = await automationService.create(request.tenantId, body);
    return reply.code(201).send(ok(row));
  });

  app.put('/:id/toggle', { preHandler: ADMIN }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const active = (request.body as { active?: boolean })?.active ?? true;
    return ok(await automationService.toggle(request.tenantId, id, active));
  });

  app.delete('/:id', { preHandler: ADMIN }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    await automationService.remove(request.tenantId, id);
    return reply.code(204).send();
  });

  app.get('/:id/logs', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await automationService.logs(request.tenantId, id));
  });
}

export async function internalN8nRoutes(app: FastifyInstance) {
  app.post('/internal/n8n/trigger', async (request) => {
    const secret = request.headers['x-internal-secret'];
    const expected = env.INTERNAL_API_SECRET;
    if (!expected || secret !== expected) {
      throw new UnauthorizedError('Invalid internal secret');
    }
    const body = internalTriggerSchema.parse(request.body);
    return ok(await automationService.triggerInternal(body));
  });
}
