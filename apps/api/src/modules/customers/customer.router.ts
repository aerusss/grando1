import type { FastifyInstance, FastifyRequest } from 'fastify';
import { customerService } from './customer.service.js';
import {
  createCustomerSchema,
  updateCustomerSchema,
  listCustomersQuerySchema,
  createInteractionSchema,
  idParamSchema,
} from './customer.schema.js';
import { ok, buildPaginationMeta } from '../../shared/utils/response.js';
import { BadRequestError } from '../../shared/errors/index.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';

const CAN_WRITE = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER', 'SALESPERSON');
const CAN_DEACTIVATE = requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER');

function actor(request: FastifyRequest) {
  return {
    userId: request.user.sub,
    tenantId: request.tenantId,
    ip: request.ip,
    ua: request.headers['user-agent'],
  };
}

export async function customerRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  app.get('/', async (request) => {
    const query = listCustomersQuerySchema.parse(request.query);
    const { items, total } = await customerService.list(request.tenantId, query);
    return ok(items, { meta: buildPaginationMeta(total, query.page, query.pageSize) });
  });

  app.get('/:id', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await customerService.getById(request.tenantId, id));
  });

  app.post('/', { preHandler: CAN_WRITE }, async (request, reply) => {
    const body = createCustomerSchema.parse(request.body);
    const customer = await customerService.create(actor(request), body);
    return reply.code(201).send(ok(customer, { message: 'Customer created' }));
  });

  app.put('/:id', { preHandler: CAN_WRITE }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const body = updateCustomerSchema.parse(request.body);
    return ok(await customerService.update(actor(request), id, body), {
      message: 'Customer updated',
    });
  });

  app.delete('/:id', { preHandler: CAN_DEACTIVATE }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    await customerService.deactivate(actor(request), id);
    return reply.code(204).send();
  });

  app.get('/:id/interactions', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await customerService.getInteractions(request.tenantId, id));
  });

  app.post('/:id/interactions', { preHandler: CAN_WRITE }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    const body = createInteractionSchema.parse(request.body);
    const interaction = await customerService.addInteraction(actor(request), id, body);
    return reply.code(201).send(ok(interaction));
  });

  app.post('/:id/documents', { preHandler: CAN_WRITE }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    if (!request.isMultipart()) throw new BadRequestError('multipart/form-data required');

    let docType = 'OTHER';
    let file: { buffer: Buffer; filename: string; mimeType: string } | null = null;

    for await (const part of request.parts()) {
      if (part.type === 'field' && part.fieldname === 'type') {
        docType = String(part.value);
      } else if (part.type === 'file') {
        const buffer = await part.toBuffer();
        file = { buffer, filename: part.filename, mimeType: part.mimetype };
      }
    }

    if (!file) throw new BadRequestError('File required');

    const doc = await customerService.addDocument(actor(request), id, file, docType);
    return reply.code(201).send(ok(doc));
  });

  app.get('/:id/deals', async (request) => {
    const { id } = idParamSchema.parse(request.params);
    return ok(await customerService.getDeals(request.tenantId, id));
  });
}
