import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import fastifyStatic from '@fastify/static';
import swagger from '@fastify/swagger';
import scalarApiReference from '@scalar/fastify-api-reference';
import { serializerCompiler, validatorCompiler } from 'fastify-type-provider-zod';
import path from 'node:path';
import fs from 'node:fs';
import { nanoid } from 'nanoid';

import { env, isProduction } from '@autocrm/config';
import { logger } from './shared/utils/logger.js';
import { errorHandler } from './shared/middlewares/error-handler.js';
import authPlugin from './shared/middlewares/auth.middleware.js';
import requestContextPlugin from './shared/middlewares/request-context.js';
import { tenantRateLimitPlugin } from './shared/middlewares/tenant-rate-limit.middleware.js';

import { healthRoutes } from './modules/health/health.router.js';
import { authRoutes } from './modules/auth/auth.router.js';
import { vehicleRoutes } from './modules/vehicles/vehicle.router.js';
import { customerRoutes } from './modules/customers/customer.router.js';
import { userRoutes } from './modules/users/user.router.js';
import { leadRoutes } from './modules/leads/lead.router.js';
import { leadWebhookRoutes } from './modules/leads/lead.webhook.router.js';
import { dealRoutes } from './modules/deals/deal.router.js';
import { pipelineRoutes } from './modules/pipeline/pipeline.router.js';
import { aiRoutes } from './modules/ai/ai.router.js';
import { financeRoutes } from './modules/finance/finance.router.js';
import { dashboardRoutes } from './modules/dashboard/dashboard.router.js';
import { campaignRoutes } from './modules/campaigns/campaign.router.js';
import { automationRoutes, internalN8nRoutes } from './modules/automations/automation.router.js';
import { assistantRoutes } from './modules/assistant/assistant.router.js';
import { learningRoutes } from './modules/learning/learning.router.js';

const API_PREFIX = '/api/v1';

export async function buildApp(): Promise<FastifyInstance> {
  const app = Fastify({
    logger: false,
    trustProxy: true,
    disableRequestLogging: true,
    bodyLimit: 25 * 1024 * 1024,
    genReqId: (req) => (req.headers['x-request-id'] as string | undefined) ?? nanoid(12),
  });

  app.setValidatorCompiler(validatorCompiler);
  app.setSerializerCompiler(serializerCompiler);
  app.setErrorHandler(errorHandler);

  await app.register(requestContextPlugin);

  await app.register(helmet, {
    contentSecurityPolicy: isProduction() ? undefined : false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
  });

  await app.register(cors, {
    origin: (origin, cb) => {
      if (!origin) return cb(null, true);
      const allowed = env.CORS_ORIGINS;
      if (allowed.includes('*') || allowed.includes(origin)) return cb(null, true);
      // permit any subdomain of the configured root domains
      const ok = allowed.some((a) => origin.endsWith(a.replace(/^https?:\/\//, '')));
      cb(null, ok);
    },
    credentials: true,
  });

  await app.register(rateLimit, {
    max: 100,
    timeWindow: '1 minute',
    cache: 10000,
    allowList: ['127.0.0.1'],
    keyGenerator: (req) =>
      (req.headers['x-forwarded-for'] as string | undefined) ?? req.ip ?? 'anonymous',
  });

  await app.register(jwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: env.JWT_EXPIRES_IN },
  });

  await app.register(authPlugin);

  await app.register(multipart, {
    limits: {
      fileSize: 25 * 1024 * 1024,
      files: 20,
    },
  });

  // Static serving for local uploads
  if (env.STORAGE_PROVIDER === 'local') {
    const uploadDir = path.resolve(env.LOCAL_STORAGE_PATH);
    if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir, { recursive: true });
    await app.register(fastifyStatic, {
      root: uploadDir,
      prefix: '/uploads/',
      decorateReply: false,
    });
  }

  if (env.ENABLE_SWAGGER) {
    await app.register(swagger, {
      openapi: {
        info: {
          title: 'AutoCRM API',
          description: 'SaaS multi-tenant para gestão de lojas de veículos',
          version: '0.1.0',
        },
        servers: [{ url: env.API_PUBLIC_URL }],
        components: {
          securitySchemes: {
            bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
          },
        },
        security: [{ bearerAuth: [] }],
      },
    });
    await app.register(scalarApiReference, {
      routePrefix: '/docs',
      configuration: {
        theme: 'purple',
        pageTitle: 'AutoCRM API Reference',
      },
    });
  }

  app.addHook('onResponse', async (request, reply) => {
    const ms = reply.elapsedTime;
    logger.info('request completed', {
      requestId: request.id,
      tenantId: (request as unknown as { tenantId?: string }).tenantId,
      userId: (request as unknown as { user?: { sub?: string } }).user?.sub,
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      durationMs: Math.round(ms),
    });
  });

  // ---------- Routes ----------
  await app.register(healthRoutes);

  await app.register(
    async (api) => {
      await api.register(tenantRateLimitPlugin);
      await api.register(
        async (authScope) => {
          await authScope.register(rateLimit, {
            max: 10,
            timeWindow: '1 minute',
            keyGenerator: (req) => `auth:${req.ip}`,
          });
          await authScope.register(authRoutes);
        },
        { prefix: '/auth' },
      );
      await api.register(vehicleRoutes, { prefix: '/vehicles' });
      await api.register(customerRoutes, { prefix: '/customers' });
      await api.register(userRoutes, { prefix: '/users' });
      await api.register(leadRoutes, { prefix: '/leads' });
      await api.register(dealRoutes, { prefix: '/deals' });
      await api.register(pipelineRoutes, { prefix: '/pipeline' });
      await api.register(aiRoutes, { prefix: '/ai' });
      await api.register(financeRoutes, { prefix: '/finance' });
      await api.register(dashboardRoutes, { prefix: '/dashboard' });
      await api.register(campaignRoutes, { prefix: '/campaigns' });
      await api.register(automationRoutes, { prefix: '/automations' });
      await api.register(assistantRoutes, { prefix: '/assistant' });
      await api.register(learningRoutes, { prefix: '/learning' });
    },
    { prefix: API_PREFIX },
  );

  await app.register(internalN8nRoutes, { prefix: API_PREFIX });

  // Public webhook surface — NO `/api/v1` prefix, NO JWT. Each route
  // performs its own header-based tenant authentication.
  await app.register(leadWebhookRoutes, { prefix: '/webhooks/leads' });

  app.setNotFoundHandler((request, reply) => {
    void reply.code(404).send({
      error: `Route ${request.method} ${request.url} not found`,
      code: 'ROUTE_NOT_FOUND',
    });
  });

  logger.info(`API routes registered under ${API_PREFIX}`);

  return app;
}
