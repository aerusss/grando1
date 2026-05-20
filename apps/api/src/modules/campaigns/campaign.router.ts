import type { FastifyInstance } from 'fastify';
import { campaignService } from './campaign.service.js';
import {
  createCampaignSchema,
  idParamSchema,
  updateCampaignSchema,
} from './campaign.schema.js';
import { ok } from '../../shared/utils/response.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';

const CAN_READ = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER');
const CAN_WRITE = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER');

export async function campaignRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);
  app.addHook('preHandler', CAN_READ);

  app.get('/', async (request) => {
    return ok(await campaignService.list(request.tenantId));
  });

  app.get('/reports/roi', async (request) => {
    return ok(await campaignService.roiReport(request.tenantId));
  });

  app.post('/sync', { preHandler: CAN_WRITE }, async (request) => {
    const result = await campaignService.sync(request.tenantId);
    return ok(result, { message: 'Sincronização de campanhas concluída' });
  });

  app.get('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await campaignService.getById(request.tenantId, id));
  });

  app.post('/', { preHandler: CAN_WRITE }, async (request) => {
    const body = createCampaignSchema.parse(request.body);
    return ok(await campaignService.create(request.tenantId, body));
  });

  app.patch('/:id', { preHandler: CAN_WRITE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const body = updateCampaignSchema.parse(request.body);
    return ok(await campaignService.update(request.tenantId, id, body));
  });
}
