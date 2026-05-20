import { buildApp } from './app.js';
import { env, loadEnv } from '@autocrm/config';
import { initTelemetry } from './config/telemetry.js';
import { logger } from './shared/utils/logger.js';
import { prisma } from '@autocrm/database';
import { closeRedis } from './shared/utils/redis.js';
import { startWorkers, stopWorkers } from './jobs/workers/index.js';
import { closeAllQueues } from './jobs/queues.js';

async function bootstrap() {
  loadEnv();
  await initTelemetry();

  const app = await buildApp();

  try {
    await prisma.$connect();
    logger.info('Database connected');
  } catch (err) {
    logger.error('Failed to connect to database', { error: (err as Error).message });
    process.exit(1);
  }

  try {
    await app.listen({ port: env.API_PORT, host: env.API_HOST });
    logger.info(`🚀 AutoCRM API listening on http://${env.API_HOST}:${env.API_PORT}`);
    if (env.ENABLE_SWAGGER) {
      logger.info(`📚 Swagger UI:  http://${env.API_HOST}:${env.API_PORT}/docs`);
    }
  } catch (err) {
    logger.error('Failed to start server', { error: (err as Error).message });
    await prisma.$disconnect();
    process.exit(1);
  }

  // Background workers share the same Redis pool as the API. Disable via
  // ENABLE_WORKERS=false if you want to run them in a separate process.
  // Failures here are non-fatal — the API stays up and we log loudly.
  if (env.ENABLE_WORKERS !== false) {
    try {
      startWorkers();
    } catch (err) {
      logger.error('Failed to start background workers', {
        error: (err as Error).message,
      });
    }
  }

  const shutdown = async (signal: string) => {
    logger.info(`Received ${signal}, shutting down gracefully...`);
    try {
      await app.close();
      await stopWorkers();
      await closeAllQueues();
      await prisma.$disconnect();
      await closeRedis();
      logger.info('Cleanup complete. Bye.');
      process.exit(0);
    } catch (err) {
      logger.error('Error during shutdown', { error: (err as Error).message });
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('unhandledRejection', (reason) => {
    logger.error('Unhandled rejection', { reason: String(reason) });
  });
  process.on('uncaughtException', (err) => {
    logger.error('Uncaught exception', { error: err.message, stack: err.stack });
    process.exit(1);
  });
}

bootstrap().catch((err) => {
  // eslint-disable-next-line no-console
  console.error('Fatal bootstrap error:', err);
  process.exit(1);
});
