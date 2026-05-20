import type { FastifyInstance } from 'fastify';
import { dashboardService } from './dashboard.service.js';
import { ok } from '../../shared/utils/response.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';

export async function dashboardRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  app.get('/overview', async (request) => {
    return ok(await dashboardService.overview(request.tenantId));
  });

  app.get('/sales', async (request) => {
    return ok(await dashboardService.sales(request.tenantId));
  });

  app.get('/stock', async (request) => {
    return ok(await dashboardService.stock(request.tenantId));
  });

  app.get('/leads', async (request) => {
    return ok(await dashboardService.leadsMetrics(request.tenantId));
  });

  app.get('/finance', async (request) => {
    return ok(await dashboardService.financeMetrics(request.tenantId));
  });
}
