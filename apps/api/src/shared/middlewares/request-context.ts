import fp from 'fastify-plugin';
import type { FastifyInstance } from 'fastify';

/**
 * Attaches a `requestId` to every request. The value mirrors Fastify's built-in `request.id`
 * (which we configure via `genReqId` in `buildApp`).
 */
async function requestContextPlugin(app: FastifyInstance) {
  app.addHook('onRequest', async (request, reply) => {
    const requestId = request.id;
    request.requestId = requestId;
    void reply.header('x-request-id', requestId);
  });
}

export default fp(requestContextPlugin, { name: 'request-context' });
