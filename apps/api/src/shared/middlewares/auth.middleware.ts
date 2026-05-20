import type { FastifyInstance, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { UnauthorizedError } from '../errors/index.js';

/**
 * Fastify plugin registering the `authenticate` decorator. Verifies the JWT,
 * extracts the payload and decorates the request with `user`, `tenantId`
 * and `storeId` for downstream handlers.
 */
async function authPlugin(app: FastifyInstance) {
  app.decorate('authenticate', async function (request: FastifyRequest) {
    try {
      await request.jwtVerify();
    } catch {
      throw new UnauthorizedError('Invalid or expired token');
    }

    const payload = request.user;
    if (!payload?.tenantId) throw new UnauthorizedError('Token missing tenant context');

    request.tenantId = payload.tenantId;
    request.storeId = payload.storeId ?? null;
  });
}

export default fp(authPlugin, { name: 'auth-middleware' });
