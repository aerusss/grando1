import type { FastifyInstance, FastifyRequest } from 'fastify';
import { userService } from './user.service.js';
import {
  inviteUserSchema,
  updateUserSchema,
  updateRoleSchema,
  listUsersQuerySchema,
  idParamSchema,
} from './user.schema.js';
import { ok, buildPaginationMeta } from '../../shared/utils/response.js';
import { requireRole } from '../../shared/middlewares/rbac.middleware.js';
import { requireTenantContext } from '../../shared/middlewares/tenant.middleware.js';

const ADMIN_ONLY = requireRole('SUPER_ADMIN', 'ADMIN');

function actor(request: FastifyRequest) {
  return {
    userId: request.user.sub,
    tenantId: request.tenantId,
    role: request.user.role,
    ip: request.ip,
    ua: request.headers['user-agent'],
  };
}

export async function userRoutes(app: FastifyInstance) {
  app.addHook('preHandler', app.authenticate);
  app.addHook('preHandler', requireTenantContext);

  app.get('/', { preHandler: requireRole('SUPER_ADMIN', 'ADMIN', 'MANAGER') }, async (request) => {
    const query = listUsersQuerySchema.parse(request.query);
    const { items, total } = await userService.list(request.tenantId, query);
    return ok(items, { meta: buildPaginationMeta(total, query.page, query.pageSize) });
  });

  app.post('/', { preHandler: ADMIN_ONLY }, async (request, reply) => {
    const body = inviteUserSchema.parse(request.body);
    const user = await userService.invite(actor(request), body);
    return reply.code(201).send(ok(user, { message: 'User invited' }));
  });

  app.put('/:id', { preHandler: ADMIN_ONLY }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const body = updateUserSchema.parse(request.body);
    return ok(await userService.update(actor(request), id, body), { message: 'User updated' });
  });

  app.put('/:id/role', { preHandler: ADMIN_ONLY }, async (request) => {
    const { id } = idParamSchema.parse(request.params);
    const body = updateRoleSchema.parse(request.body);
    return ok(await userService.updateRole(actor(request), id, body));
  });

  app.delete('/:id', { preHandler: ADMIN_ONLY }, async (request, reply) => {
    const { id } = idParamSchema.parse(request.params);
    await userService.deactivate(actor(request), id);
    return reply.code(204).send();
  });
}
