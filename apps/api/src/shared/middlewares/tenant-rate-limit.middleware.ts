import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { getRedis } from '../utils/redis.js';
import { RateLimitError } from '../errors/index.js';

const WINDOW_SEC = 60;
const MAX_PER_TENANT = 1000;

/**
 * Per-tenant API rate limit (1000 req/min). Runs after JWT + tenant context.
 */
export async function tenantRateLimitPlugin(app: FastifyInstance) {
  app.addHook('preHandler', async (request: FastifyRequest, _reply: FastifyReply) => {
    const tenantId = (request as FastifyRequest & { tenantId?: string }).tenantId;
    if (!tenantId) return;

    const redis = getRedis();
    const key = `ratelimit:tenant:${tenantId}`;
    try {
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, WINDOW_SEC);
      if (count > MAX_PER_TENANT) {
        throw new RateLimitError(`Tenant rate limit exceeded (${MAX_PER_TENANT}/min)`);
      }
    } catch (err) {
      if (err instanceof RateLimitError) throw err;
      /* Redis down — do not block traffic */
    }
  });
}
