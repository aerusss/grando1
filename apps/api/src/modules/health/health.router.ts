import type { FastifyInstance } from 'fastify';
import { prisma } from '@autocrm/database';
import { getRedis } from '../../shared/utils/redis.js';
import { isN8nConfigured, n8nClient } from '../../config/n8n.js';

const APP_VERSION = '1.0.0';
const N8N_TIMEOUT_MS = 2000;

async function checkDatabase(): Promise<'ok' | 'error'> {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return 'ok';
  } catch {
    return 'error';
  }
}

async function checkRedis(): Promise<'ok' | 'error'> {
  try {
    const redis = getRedis();
    const pong = await redis.ping();
    return pong === 'PONG' ? 'ok' : 'error';
  } catch {
    return 'error';
  }
}

async function checkN8n(): Promise<'ok' | 'error' | 'skipped'> {
  if (!isN8nConfigured()) return 'skipped';
  try {
    const ok = await Promise.race([
      n8nClient.healthcheck(),
      new Promise<boolean>((resolve) => setTimeout(() => resolve(false), N8N_TIMEOUT_MS)),
    ]);
    return ok ? 'ok' : 'error';
  } catch {
    return 'error';
  }
}

export async function healthRoutes(app: FastifyInstance) {
  app.get('/health', async (_request, reply) => {
    const [database, redis, n8n] = await Promise.all([
      checkDatabase(),
      checkRedis(),
      checkN8n(),
    ]);

    const services = { database, redis, n8n };
    const hardFailed = database === 'error' || redis === 'error';

    const body = {
      status: hardFailed ? 'unhealthy' : n8n === 'error' ? 'degraded' : 'ok',
      version: APP_VERSION,
      timestamp: new Date().toISOString(),
      services,
      uptime: Math.floor(process.uptime()),
    };

    const code = hardFailed ? 503 : 200;
    return reply.code(code).send(body);
  });

  app.get('/health/ready', async (_request, reply) => {
    const database = await checkDatabase();
    const redis = await checkRedis();
    const ready = database === 'ok' && redis === 'ok';
    return reply.code(ready ? 200 : 503).send({
      status: ready ? 'ready' : 'not_ready',
      services: { database, redis },
    });
  });
}
