import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { Prisma } from '@autocrm/database';
import { ZodError } from 'zod';
import { AppError } from '../errors/index.js';
import { logger } from '../utils/logger.js';

/**
 * Global error handler. Normalises every thrown error into the API error
 * envelope: `{ error, code?, details? }`.
 */
export function errorHandler(
  err: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply,
): FastifyReply {
  const requestContext = {
    requestId: request.id,
    method: request.method,
    url: request.url,
    tenantId: (request as unknown as { tenantId?: string }).tenantId,
    userId: (request as unknown as { user?: { sub?: string } }).user?.sub,
  };

  // Zod validation errors
  if (err instanceof ZodError) {
    return reply.code(422).send({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    });
  }

  // Domain errors
  if (err instanceof AppError) {
    if (err.statusCode >= 500) {
      logger.error(err.message, { ...requestContext, code: err.code, stack: err.stack });
    } else {
      logger.warn(err.message, { ...requestContext, code: err.code });
    }
    return reply.code(err.statusCode).send({
      error: err.message,
      code: err.code,
      ...(err.details ? { details: err.details } : {}),
    });
  }

  // Prisma errors
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = (err.meta?.target as string[] | undefined)?.join(', ') ?? 'field';
      return reply.code(409).send({
        error: `Unique constraint failed on ${target}`,
        code: 'CONFLICT',
      });
    }
    if (err.code === 'P2025') {
      return reply.code(404).send({ error: 'Record not found', code: 'NOT_FOUND' });
    }
    logger.error('Prisma error', { ...requestContext, code: err.code, message: err.message });
    return reply.code(400).send({ error: 'Database error', code: err.code });
  }

  // Fastify validation errors
  const fastifyErr = err as FastifyError;
  if (fastifyErr.validation) {
    return reply.code(422).send({
      error: 'Validation failed',
      code: 'VALIDATION_ERROR',
      details: fastifyErr.validation,
    });
  }

  if (typeof fastifyErr.statusCode === 'number' && fastifyErr.statusCode < 500) {
    return reply.code(fastifyErr.statusCode).send({
      error: fastifyErr.message,
      code: fastifyErr.code ?? 'CLIENT_ERROR',
    });
  }

  logger.error('Unhandled error', {
    ...requestContext,
    name: err.name,
    message: err.message,
    stack: err.stack,
  });

  return reply.code(500).send({
    error: 'Internal server error',
    code: 'INTERNAL_ERROR',
  });
}
