import type { FastifyInstance } from 'fastify';
import { financeService } from './finance.service.js';
import {
  cashflowQuerySchema,
  createTransactionSchema,
  dreQuerySchema,
  idParamSchema,
  listTransactionsQuerySchema,
} from './finance.schema.js';
import { buildPaginationMeta, ok } from '../../shared/utils/response.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';

const CAN_READ = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'FINANCIAL');
const CAN_WRITE = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'FINANCIAL');

function actor(request: { user: { sub: string }; tenantId: string; ip: string; headers: Record<string, unknown> }) {
  return {
    userId: request.user.sub,
    tenantId: request.tenantId,
    ip: request.ip,
    ua: request.headers['user-agent'] as string | undefined,
  };
}

export async function financeRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  app.get('/transactions', { preHandler: CAN_READ }, async (request) => {
    const query = listTransactionsQuerySchema.parse(request.query);
    const { items, total } = await financeService.list(request.tenantId, query);
    return ok(items, { meta: buildPaginationMeta(total, query.page, query.pageSize) });
  });

  app.post('/transactions', { preHandler: CAN_WRITE }, async (request, reply) => {
    const body = createTransactionSchema.parse(request.body);
    const tx = await financeService.create(actor(request), body);
    return reply.code(201).send(ok(tx, { message: 'Transaction created' }));
  });

  app.post('/transactions/:id/pay', { preHandler: CAN_WRITE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await financeService.markPaid(actor(request), id), { message: 'Marked as paid' });
  });

  app.get('/cashflow', { preHandler: CAN_READ }, async (request) => {
    const query = cashflowQuerySchema.parse(request.query);
    return ok(await financeService.cashflow(request.tenantId, query));
  });

  app.get('/dre', { preHandler: requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'FINANCIAL') }, async (request) => {
    const query = dreQuerySchema.parse(request.query);
    return ok(await financeService.dre(request.tenantId, query));
  });

  app.get('/reports/vehicle-profitability', { preHandler: CAN_READ }, async (request) => {
    return ok(await financeService.vehicleProfitability(request.tenantId));
  });

  app.get('/reports/salesperson-performance', { preHandler: CAN_READ }, async (request) => {
    return ok(await financeService.salespersonPerformance(request.tenantId));
  });

  app.get('/export', { preHandler: CAN_READ }, async (request, reply) => {
    const query = listTransactionsQuerySchema.parse(request.query);
    reply.header('Content-Type', 'text/csv; charset=utf-8');
    reply.header('Content-Disposition', 'attachment; filename="transactions.csv"');
    return reply.send(financeService.exportCsvStream(request.tenantId, query));
  });
}
