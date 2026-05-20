import { PrismaClient, Prisma } from '@prisma/client';

declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

const logLevels: Prisma.LogLevel[] =
  process.env.NODE_ENV === 'development' ? ['warn', 'error'] : ['error'];

/**
 * Singleton Prisma client. Re-uses the same instance in dev to avoid
 * exhausting database connections on hot reload.
 */
export const prisma: PrismaClient =
  globalThis.__prisma ??
  new PrismaClient({
    log: logLevels.map((level) => ({ emit: 'stdout', level })),
    errorFormat: 'minimal',
  });

if (process.env.NODE_ENV !== 'production') {
  globalThis.__prisma = prisma;
}

export * from '@prisma/client';
export { Prisma };
export default prisma;
