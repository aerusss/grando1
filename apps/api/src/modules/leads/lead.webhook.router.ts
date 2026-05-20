import type { FastifyInstance, FastifyRequest } from 'fastify';
import { leadService } from './lead.service.js';
import {
  webhookLeadPayloadSchema,
  webhookSourceParamSchema,
} from './lead.schema.js';
import { ok } from '../../shared/utils/response.js';
import { RateLimitError, UnauthorizedError } from '../../shared/errors/index.js';
import { logger } from '../../shared/utils/logger.js';
import { getRedis } from '../../shared/utils/redis.js';

const TENANT_HEADER = 'x-autocrm-tenant';
const TOKEN_HEADER = 'x-autocrm-token';
const IDEMPOTENCY_HEADER = 'x-autocrm-idempotency-key';

function header(request: FastifyRequest, name: string): string | undefined {
  const v = request.headers[name];
  if (Array.isArray(v)) return v[0];
  return typeof v === 'string' && v.length > 0 ? v : undefined;
}

/**
 * Public router mounted at `/webhooks/leads`. **No JWT.** Each request is
 * authenticated by:
 *   1. `X-AutoCRM-Tenant`  — slug of the receiving tenant
 *   2. `X-AutoCRM-Token`   — the secret rotated via
 *      `POST /api/v1/leads/webhook-token` (constant-time compared in the
 *      service against `Tenant.settings.webhooks.leads.token`)
 *
 * Optional headers:
 *   - `X-AutoCRM-Idempotency-Key` — alternative location for the
 *     `idempotencyKey` body field. The body field wins if both are sent.
 *
 * Vendor payloads are NEVER parsed here — n8n is responsible for
 * normalizing Meta / Google / WhatsApp / OLX shapes into the
 * `webhookLeadPayloadSchema` contract before forwarding.
 */
const WEBHOOK_MAX_PER_MINUTE = 30;

export async function leadWebhookRoutes(app: FastifyInstance) {
  app.addHook('onRequest', async (request) => {
    try {
      const redis = getRedis();
      const key = `webhook:rl:${request.ip ?? 'unknown'}`;
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, 60);
      if (count > WEBHOOK_MAX_PER_MINUTE) {
        throw new RateLimitError('Webhook rate limit exceeded (30/min per IP)');
      }
    } catch (err) {
      if (err instanceof RateLimitError) throw err;
      logger.warn('webhook rate-limit check skipped', { error: (err as Error).message });
    }
  });

  app.post('/:source', async (request, reply) => {
    const { source } = webhookSourceParamSchema.parse(request.params);

    const tenantSlug = header(request, TENANT_HEADER);
    const token = header(request, TOKEN_HEADER);
    if (!tenantSlug || !token) {
      throw new UnauthorizedError('Missing tenant or token header');
    }

    const tenantId = await leadService.authenticateWebhook(tenantSlug, token);

    const headerIdem = header(request, IDEMPOTENCY_HEADER);
    const parsed = webhookLeadPayloadSchema.parse(request.body);
    if (!parsed.idempotencyKey && headerIdem) parsed.idempotencyKey = headerIdem;

    const result = await leadService.ingestWebhook(tenantId, source, parsed, request.ip);

    logger.info('lead webhook ingested', {
      tenantId,
      source,
      leadId: result.lead.id,
      duplicated: result.duplicated,
      reason: result.reason,
      externalId: parsed.externalId,
    });

    return reply.code(result.duplicated ? 200 : 201).send(
      ok(
        {
          leadId: result.lead.id,
          status: result.lead.status,
          assigneeId: result.lead.assigneeId,
          duplicated: result.duplicated,
          reason: result.reason,
        },
        {
          message: result.duplicated
            ? 'Existing lead reused (duplicate detected)'
            : 'Lead created',
        },
      ),
    );
  });

  // Lightweight reachability probe — handy for n8n "Test" workflows.
  app.get('/_status', async (request) => {
    const tenantSlug = header(request, TENANT_HEADER);
    const token = header(request, TOKEN_HEADER);
    if (!tenantSlug || !token) {
      throw new UnauthorizedError('Missing tenant or token header');
    }
    await leadService.authenticateWebhook(tenantSlug, token);
    return ok({ ok: true, tenantSlug });
  });
}
