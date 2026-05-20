import crypto from 'node:crypto';
import { env } from '@autocrm/config';
import {
  Prisma,
  prisma,
  type AutomationTrigger,
  type Lead,
  type LeadSource,
  type LeadStatus,
} from '@autocrm/database';
import type { z } from 'zod';
import { leadRepository } from './lead.repository.js';
import {
  STATUS_TRANSITIONS,
  type createLeadInteractionSchema,
  type createLeadSchema,
  type updateLeadSchema,
  type listLeadsQuerySchema,
} from './lead.schema.js';
import type {
  ActorContext,
  IngestResult,
  NormalizedLeadPayload,
} from './lead.types.js';
import { BadRequestError, NotFoundError, UnauthorizedError } from '../../shared/errors/index.js';
import { audit } from '../../shared/utils/audit.js';
import { logger } from '../../shared/utils/logger.js';
import { getRedis } from '../../shared/utils/redis.js';
import { n8nClient } from '../../config/n8n.js';

type CreateInput = z.infer<typeof createLeadSchema>;
type UpdateInput = z.infer<typeof updateLeadSchema>;
type ListQuery = z.infer<typeof listLeadsQuerySchema>;
type InteractionInput = z.infer<typeof createLeadInteractionSchema>;

/**
 * Webhook token lives under `Tenant.settings.webhooks.leads`. We keep the
 * shape forward-compatible — additional channels (deals, customers…) can
 * be added later without re-shaping existing tenants.
 */
interface TenantSettings {
  webhooks?: {
    leads?: {
      token?: string;
      label?: string;
      rotatedAt?: string;
      /** Per-source HMAC secrets — used in Sprint 3 for signed payloads. */
      sourceSecrets?: Record<string, string>;
    };
  };
  [k: string]: unknown;
}

const IDEMPOTENCY_TTL_SECONDS = 60 * 60 * 24;

export class LeadService {
  // ============================================================
  // Authenticated CRUD
  // ============================================================

  async list(tenantId: string, query: ListQuery, actorUserId: string) {
    return leadRepository.findManyByTenant(tenantId, query, actorUserId);
  }

  async getById(tenantId: string, id: string) {
    const lead = await leadRepository.findById(tenantId, id);
    if (!lead) throw new NotFoundError('Lead');
    return lead;
  }

  async statsByStatus(tenantId: string) {
    const grouped = await leadRepository.countByStatus(tenantId);
    return grouped.map((g) => ({ status: g.status, count: g._count }));
  }

  /** Ordered funnel for charts — excludes ARCHIVED. */
  async statsFunnel(tenantId: string) {
    const ORDER: LeadStatus[] = [
      'NEW',
      'CONTACTED',
      'QUALIFIED',
      'NEGOTIATING',
      'PROPOSAL_SENT',
      'WON',
      'LOST',
    ];
    const grouped = await leadRepository.countByStatus(tenantId);
    const map = new Map(grouped.map((g) => [g.status, g._count]));
    const stages = ORDER.map((status, idx) => {
      const count = map.get(status) ?? 0;
      const nextCount =
        idx < ORDER.length - 1 ? (map.get(ORDER[idx + 1]) ?? 0) : map.get('WON') ?? 0;
      const conversionRate =
        count > 0 ? Number(((nextCount / count) * 100).toFixed(1)) : 0;
      return { status, count, conversionRate };
    });
    const total = stages.reduce((s, x) => s + x.count, 0);
    const wonDeals = map.get('WON') ?? 0;
    return {
      stages,
      totalLeads: total,
      wonDeals,
      overallConversionRate:
        total > 0 ? Number(((wonDeals / total) * 100).toFixed(1)) : 0,
    };
  }

  /** Conversion metrics for a date range (defaults: current month). */
  async statsConversion(
    tenantId: string,
    range?: { from?: Date; to?: Date },
  ) {
    const now = new Date();
    const from = range?.from ?? new Date(now.getFullYear(), now.getMonth(), 1);
    const to = range?.to ?? now;

    const [created, won, lost] = await Promise.all([
      prisma.lead.count({
        where: { tenantId, isArchived: false, createdAt: { gte: from, lte: to } },
      }),
      prisma.lead.count({
        where: {
          tenantId,
          isArchived: false,
          status: 'WON',
          updatedAt: { gte: from, lte: to },
        },
      }),
      prisma.lead.count({
        where: {
          tenantId,
          isArchived: false,
          status: 'LOST',
          updatedAt: { gte: from, lte: to },
        },
      }),
    ]);

    const closed = won + lost;

    const bySourceRaw = await prisma.lead.groupBy({
      by: ['source'],
      where: { tenantId, isArchived: false, createdAt: { gte: from, lte: to } },
      _count: true,
    });

    const bySource = await Promise.all(
      bySourceRaw.map(async (row) => {
        const sourceWon = await prisma.lead.count({
          where: {
            tenantId,
            source: row.source,
            status: 'WON',
            isArchived: false,
          },
        });
        return {
          source: row.source,
          leads: row._count,
          won: sourceWon,
          rate: row._count > 0 ? Number(((sourceWon / row._count) * 100).toFixed(1)) : 0,
          avgDaysToClose: null as number | null,
        };
      }),
    );

    return {
      period: { from: from.toISOString(), to: to.toISOString() },
      created,
      won,
      lost,
      closed,
      conversionRate: created > 0 ? Number(((won / created) * 100).toFixed(2)) : 0,
      winRate: closed > 0 ? Number(((won / closed) * 100).toFixed(2)) : 0,
      bySource,
    };
  }

  async create(actor: ActorContext, input: CreateInput): Promise<Lead> {
    await this.assertReferences(actor.tenantId, {
      storeId: input.storeId,
      vehicleId: input.vehicleId,
      customerId: input.customerId,
      assigneeId: input.assigneeId,
    });

    let assigneeId = input.assigneeId ?? null;
    if (!assigneeId && input.autoAssign) {
      assigneeId = await leadRepository.pickRoundRobinAssignee(actor.tenantId, input.storeId);
    }

    const utmCampaign = await this.resolveCampaignReference(actor.tenantId, input.utmCampaign);

    const lead = await leadRepository.create({
      tenantId: actor.tenantId,
      storeId: input.storeId ?? null,
      customerId: input.customerId ?? null,
      vehicleId: input.vehicleId ?? null,
      assigneeId,
      name: input.name,
      email: input.email,
      phone: input.phone,
      whatsapp: input.whatsapp,
      source: input.source,
      interest: input.interest,
      budget: input.budget ? new Prisma.Decimal(input.budget) : null,
      notes: input.notes,
      utmSource: input.utmSource,
      utmMedium: input.utmMedium,
      utmCampaign,
      utmTerm: input.utmTerm,
      utmContent: input.utmContent,
      nextFollowUp: input.nextFollowUp,
      status: 'NEW',
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'LEAD_CREATED',
      entity: 'Lead',
      entityId: lead.id,
      newData: { name: lead.name, source: lead.source, assigneeId },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    void this.fireLeadCreatedAutomation(actor.tenantId, lead).catch((err) =>
      logger.warn('lead automation trigger failed', { leadId: lead.id, error: (err as Error).message }),
    );

    return lead;
  }

  async update(actor: ActorContext, id: string, input: UpdateInput): Promise<Lead> {
    const existing = await leadRepository.findById(actor.tenantId, id);
    if (!existing) throw new NotFoundError('Lead');

    await this.assertReferences(actor.tenantId, {
      storeId: input.storeId,
      vehicleId: input.vehicleId,
      customerId: input.customerId,
      assigneeId: input.assigneeId,
    });

    const data: Prisma.LeadUpdateInput = {};
    const changes: Array<{ field: string; from: unknown; to: unknown }> = [];

    const track = <K extends keyof Lead>(field: K, oldVal: unknown, newVal: unknown) => {
      const o = oldVal === undefined || oldVal === null ? null : String(oldVal);
      const n = newVal === undefined || newVal === null ? null : String(newVal);
      if (o !== n) changes.push({ field: String(field), from: oldVal, to: newVal });
    };

    for (const k of Object.keys(input) as Array<keyof UpdateInput>) {
      const v = input[k];
      if (v === undefined) continue;

      switch (k) {
        case 'budget':
          data.budget = v === null ? null : new Prisma.Decimal(v as string);
          track('budget', existing.budget?.toString(), v);
          break;
        case 'storeId':
          data.store = v ? { connect: { id: v as string } } : { disconnect: true };
          track('storeId', existing.storeId, v);
          break;
        case 'vehicleId':
          data.vehicle = v ? { connect: { id: v as string } } : { disconnect: true };
          track('vehicleId', existing.vehicleId, v);
          break;
        case 'customerId':
          data.customer = v ? { connect: { id: v as string } } : { disconnect: true };
          track('customerId', existing.customerId, v);
          break;
        case 'assigneeId':
          data.assignee = v ? { connect: { id: v as string } } : { disconnect: true };
          track('assigneeId', existing.assigneeId, v);
          break;
        default:
          // @ts-expect-error dynamic mapping is safe here — Zod has validated the shape.
          data[k] = v;
          track(k as keyof Lead, existing[k as keyof typeof existing], v);
      }
    }

    if (!changes.length) return existing;

    const updated = await leadRepository.update(actor.tenantId, id, data);

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'LEAD_UPDATED',
      entity: 'Lead',
      entityId: id,
      oldData: changes.reduce<Record<string, unknown>>((acc, c) => ((acc[c.field] = c.from), acc), {}),
      newData: changes.reduce<Record<string, unknown>>((acc, c) => ((acc[c.field] = c.to), acc), {}),
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return updated;
  }

  async changeStatus(actor: ActorContext, id: string, status: LeadStatus, reason?: string) {
    const existing = await leadRepository.findById(actor.tenantId, id);
    if (!existing) throw new NotFoundError('Lead');
    if (existing.status === status) return existing;

    const allowed = STATUS_TRANSITIONS[existing.status];
    if (!allowed?.includes(status)) {
      throw new BadRequestError(
        `Invalid transition ${existing.status} → ${status}`,
        'INVALID_STATUS_TRANSITION',
        { from: existing.status, to: status, allowed },
      );
    }

    const updated = await leadRepository.update(actor.tenantId, id, {
      status,
      ...(status === 'ARCHIVED' ? { isArchived: true } : {}),
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'LEAD_STATUS_CHANGED',
      entity: 'Lead',
      entityId: id,
      oldData: { status: existing.status },
      newData: { status, reason },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    void this.fireLeadStatusChangedAutomation(actor.tenantId, updated, existing.status).catch((err) =>
      logger.warn('lead status automation trigger failed', {
        leadId: id,
        error: (err as Error).message,
      }),
    );

    return updated;
  }

  async assign(actor: ActorContext, id: string, assigneeId: string | null) {
    const existing = await leadRepository.findById(actor.tenantId, id);
    if (!existing) throw new NotFoundError('Lead');
    await this.assertReferences(actor.tenantId, { assigneeId });

    if (existing.assigneeId === assigneeId) return existing;

    const updated = await leadRepository.update(actor.tenantId, id, {
      assignee: assigneeId ? { connect: { id: assigneeId } } : { disconnect: true },
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'LEAD_ASSIGNED',
      entity: 'Lead',
      entityId: id,
      oldData: { assigneeId: existing.assigneeId },
      newData: { assigneeId },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return updated;
  }

  async archive(actor: ActorContext, id: string) {
    return this.changeStatus(actor, id, 'ARCHIVED', 'archive endpoint');
  }

  // ============================================================
  // Interactions + timeline
  // ============================================================

  /**
   * Sprint 2 uses the existing `CustomerInteraction` table as the canonical
   * timeline storage. A Lead without `customerId` is linked to a customer
   * first, then the interaction is recorded against that customer.
   */
  async listInteractions(tenantId: string, leadId: string) {
    const lead = await leadRepository.findById(tenantId, leadId);
    if (!lead) throw new NotFoundError('Lead');
    if (!lead.customerId) return [];

    return prisma.customerInteraction.findMany({
      where: { tenantId, customerId: lead.customerId },
      orderBy: { createdAt: 'desc' },
      include: { user: { select: { id: true, name: true, email: true } } },
    });
  }

  async addInteraction(actor: ActorContext, leadId: string, input: InteractionInput) {
    const lead = await leadRepository.findById(actor.tenantId, leadId);
    if (!lead) throw new NotFoundError('Lead');

    const customerId = await this.ensureCustomerForLead(actor.tenantId, lead);

    const interaction = await prisma.customerInteraction.create({
      data: {
        customerId,
        tenantId: actor.tenantId,
        userId: actor.userId,
        type: input.type,
        channel: input.channel,
        subject: input.subject,
        content: input.content,
        duration: input.duration,
        scheduledAt: input.scheduledAt,
        completedAt: input.completedAt,
      },
      include: { user: { select: { id: true, name: true, email: true } } },
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'LEAD_INTERACTION_CREATED',
      entity: 'Lead',
      entityId: leadId,
      newData: {
        interactionId: interaction.id,
        customerId,
        type: interaction.type,
        channel: interaction.channel,
      },
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return interaction;
  }

  /**
   * Lead timeline combines:
   *  - customer interactions (calls, WhatsApp, e-mail, visits, notes)
   *  - lead audit events (status moves, assignment, webhook ingestion)
   *
   * It intentionally returns a normalized list for the frontend and the AI
   * prompt layer, avoiding Prisma-specific shapes at the boundary.
   */
  async timeline(tenantId: string, leadId: string) {
    const lead = await leadRepository.findById(tenantId, leadId);
    if (!lead) throw new NotFoundError('Lead');

    const [interactions, audits] = await Promise.all([
      lead.customerId
        ? prisma.customerInteraction.findMany({
            where: { tenantId, customerId: lead.customerId },
            orderBy: { createdAt: 'desc' },
            include: { user: { select: { id: true, name: true, email: true } } },
          })
        : Promise.resolve([]),
      prisma.auditLog.findMany({
        where: { tenantId, entity: 'Lead', entityId: leadId },
        orderBy: { createdAt: 'desc' },
        include: { user: { select: { id: true, name: true, email: true } } },
        take: 100,
      }),
    ]);

    return [
      ...interactions.map((i) => ({
        id: i.id,
        kind: 'interaction' as const,
        type: i.type,
        channel: i.channel,
        subject: i.subject,
        content: i.content,
        createdAt: i.createdAt,
        scheduledAt: i.scheduledAt,
        completedAt: i.completedAt,
        user: i.user,
      })),
      ...audits.map((a) => ({
        id: a.id,
        kind: 'audit' as const,
        type: a.action,
        subject: a.action,
        content: null,
        oldData: a.oldData,
        newData: a.newData,
        createdAt: a.createdAt,
        scheduledAt: null,
        completedAt: null,
        user: a.user,
      })),
    ].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  // ============================================================
  // Webhook ingestion (public path, no JWT)
  // ============================================================

  /**
   * Authenticate a webhook call:
   *  - looks the tenant up by slug,
   *  - constant-time compares the bearer token against the one stored on
   *    `Tenant.settings.webhooks.leads.token`.
   * Returns the tenantId or throws 401.
   */
  async authenticateWebhook(tenantSlug: string, presentedToken: string): Promise<string> {
    const tenant = await prisma.tenant.findUnique({
      where: { slug: tenantSlug },
      select: { id: true, isActive: true, settings: true },
    });
    if (!tenant || !tenant.isActive) throw new UnauthorizedError('Invalid tenant');

    const settings = (tenant.settings as TenantSettings) ?? {};
    const stored = settings.webhooks?.leads?.token;
    if (!stored) throw new UnauthorizedError('Webhook not enabled for tenant');

    if (!this.safeEqual(stored, presentedToken)) {
      throw new UnauthorizedError('Invalid webhook token');
    }
    return tenant.id;
  }

  async ingestWebhook(
    tenantId: string,
    source: LeadSource,
    payload: NormalizedLeadPayload,
    ip?: string,
  ): Promise<IngestResult> {
    const idempotencyKey = payload.idempotencyKey ?? payload.externalId;
    const redis = getRedis();

    // 1. Hard idempotency — same key in last 24h → return the previous lead.
    if (idempotencyKey) {
      const cacheKey = `webhook:lead:${tenantId}:${idempotencyKey}`;
      const cached = await redis.get(cacheKey);
      if (cached) {
        const lead = await leadRepository.findById(tenantId, cached);
        if (lead) return { lead, duplicated: true, reason: 'idempotency-cache' };
      }
    }

    // 2. Soft duplicate — same phone + vehicle in last 24h → reuse, append note.
    const recent = await leadRepository.findRecentDuplicate(
      tenantId,
      payload.phone,
      payload.vehicleId,
    );
    if (recent) {
      const merged = await leadRepository.update(tenantId, recent.id, {
        notes: this.mergeNotes(recent.notes, payload),
      });
      audit({
        tenantId,
        action: 'LEAD_WEBHOOK_DEDUPED',
        entity: 'Lead',
        entityId: recent.id,
        newData: { source, externalId: payload.externalId, ip },
      });
      if (idempotencyKey) {
        await redis.set(
          `webhook:lead:${tenantId}:${idempotencyKey}`,
          merged.id,
          'EX',
          IDEMPOTENCY_TTL_SECONDS,
        );
      }
      return { lead: merged, duplicated: true, reason: 'phone+vehicle-window' };
    }

    // 3. Brand-new lead — validate references, auto-assign and persist.
    await this.assertReferences(tenantId, {
      storeId: payload.storeId,
      vehicleId: payload.vehicleId,
    });

    const assigneeId = await leadRepository.pickRoundRobinAssignee(tenantId, payload.storeId);
    const customerId = await this.upsertCustomerFromLead(tenantId, payload);
    const utmCampaign = await this.resolveCampaignReference(tenantId, payload.utmCampaign);

    const lead = await leadRepository.create({
      tenantId,
      storeId: payload.storeId ?? null,
      vehicleId: payload.vehicleId ?? null,
      customerId,
      assigneeId,
      name: payload.name,
      email: payload.email,
      phone: payload.phone,
      whatsapp: payload.whatsapp ?? payload.phone,
      source,
      interest: payload.interest,
      budget: payload.budget !== undefined ? new Prisma.Decimal(payload.budget) : null,
      notes: this.formatWebhookNotes(payload),
      utmSource: payload.utmSource,
      utmMedium: payload.utmMedium,
      utmCampaign,
      utmTerm: payload.utmTerm,
      utmContent: payload.utmContent,
      status: 'NEW',
    });

    audit({
      tenantId,
      action: 'LEAD_WEBHOOK_INGESTED',
      entity: 'Lead',
      entityId: lead.id,
      newData: { source, externalId: payload.externalId, assigneeId, ip },
    });

    if (idempotencyKey) {
      await redis.set(
        `webhook:lead:${tenantId}:${idempotencyKey}`,
        lead.id,
        'EX',
        IDEMPOTENCY_TTL_SECONDS,
      );
    }

    void this.fireLeadCreatedAutomation(tenantId, lead).catch((err) =>
      logger.warn('lead automation trigger failed', {
        leadId: lead.id,
        error: (err as Error).message,
      }),
    );

    return { lead, duplicated: false };
  }

  // ============================================================
  // Webhook token management
  // ============================================================

  async getWebhookConfig(tenantId: string) {
    const tenant = await prisma.tenant.findUnique({
      where: { id: tenantId },
      select: { slug: true, settings: true },
    });
    if (!tenant) throw new NotFoundError('Tenant');

    const settings = (tenant.settings as TenantSettings) ?? {};
    const base = env.API_PUBLIC_URL.replace(/\/$/, '');
    const tokenPlaceholder = '<seu-token>';

    const sources = [
      'META_ADS',
      'GOOGLE_ADS',
      'INSTAGRAM',
      'WHATSAPP',
      'OLX',
      'WEBMOTORS',
    ] as const;

    const endpoints = sources.map((source) => ({
      source,
      url: `${base}/webhooks/leads/${source.toLowerCase()}`,
      headers: {
        'Content-Type': 'application/json',
        'X-AutoCRM-Tenant': tenant.slug,
        'X-AutoCRM-Token': tokenPlaceholder,
      },
    }));

    const example = endpoints[0];
    const curlExample = `curl -X POST "${example.url}" \\
  -H "Content-Type: application/json" \\
  -H "X-AutoCRM-Tenant: ${tenant.slug}" \\
  -H "X-AutoCRM-Token: ${tokenPlaceholder}" \\
  -d '{"name":"João Silva","phone":"11999998888","utmCampaign":"campanha-verao","externalId":"meta-123"}'`;

    return {
      tenantSlug: tenant.slug,
      hasToken: Boolean(settings.webhooks?.leads?.token),
      label: settings.webhooks?.leads?.label,
      rotatedAt: settings.webhooks?.leads?.rotatedAt,
      endpoints,
      curlExample,
      n8nHint:
        'No n8n: use o workflow meta-ads-lead-capture ou um HTTP Request após normalizar o payload do Meta Lead Ads.',
    };
  }

  async rotateWebhookToken(actor: ActorContext, label?: string) {
    const tenant = await prisma.tenant.findUnique({ where: { id: actor.tenantId } });
    if (!tenant) throw new NotFoundError('Tenant');

    const token = crypto.randomBytes(32).toString('hex');
    const settings = (tenant.settings as TenantSettings) ?? {};
    const next: TenantSettings = {
      ...settings,
      webhooks: {
        ...(settings.webhooks ?? {}),
        leads: {
          token,
          label,
          rotatedAt: new Date().toISOString(),
          sourceSecrets: settings.webhooks?.leads?.sourceSecrets,
        },
      },
    };

    await prisma.tenant.update({
      where: { id: actor.tenantId },
      data: { settings: next as unknown as Prisma.InputJsonValue },
    });

    audit({
      tenantId: actor.tenantId,
      userId: actor.userId,
      action: 'LEAD_WEBHOOK_TOKEN_ROTATED',
      entity: 'Tenant',
      entityId: actor.tenantId,
      ipAddress: actor.ip,
      userAgent: actor.ua,
    });

    return { token, label, rotatedAt: next.webhooks?.leads?.rotatedAt };
  }

  // ============================================================
  // Helpers
  // ============================================================

  /**
   * Validates that every FK the caller is trying to link belongs to the same
   * tenant. Doing this in one place keeps the multi-tenant invariant tight —
   * no service can accidentally connect a lead to another tenant's vehicle.
   */
  private async assertReferences(
    tenantId: string,
    refs: { storeId?: string | null; vehicleId?: string | null; customerId?: string | null; assigneeId?: string | null },
  ): Promise<void> {
    const checks: Array<Promise<unknown>> = [];

    if (refs.storeId) {
      checks.push(
        prisma.store.findFirst({ where: { id: refs.storeId, tenantId } }).then((s) => {
          if (!s) throw new BadRequestError('store not found in this tenant', 'INVALID_STORE');
        }),
      );
    }
    if (refs.vehicleId) {
      checks.push(
        prisma.vehicle.findFirst({ where: { id: refs.vehicleId, tenantId } }).then((v) => {
          if (!v) throw new BadRequestError('vehicle not found in this tenant', 'INVALID_VEHICLE');
        }),
      );
    }
    if (refs.customerId) {
      checks.push(
        prisma.customer.findFirst({ where: { id: refs.customerId, tenantId } }).then((c) => {
          if (!c) throw new BadRequestError('customer not found in this tenant', 'INVALID_CUSTOMER');
        }),
      );
    }
    if (refs.assigneeId) {
      checks.push(
        prisma.user
          .findFirst({ where: { id: refs.assigneeId, tenantId, isActive: true } })
          .then((u) => {
            if (!u) throw new BadRequestError('assignee not found in this tenant', 'INVALID_ASSIGNEE');
          }),
      );
    }

    await Promise.all(checks);
  }

  /**
   * Ensures the lead has a Customer row so interactions have a durable owner.
   * This is intentionally not a separate LeadInteraction table yet; it keeps
   * Sprint 2 moving without a schema migration while preserving future options.
   */
  private async ensureCustomerForLead(
    tenantId: string,
    lead: Pick<Lead, 'id' | 'customerId' | 'name' | 'email' | 'phone' | 'whatsapp'>,
  ): Promise<string> {
    if (lead.customerId) return lead.customerId;

    const existing = await prisma.customer.findFirst({
      where: { tenantId, phone: lead.phone },
      select: { id: true, email: true, whatsapp: true },
    });

    const customer =
      existing ??
      (await prisma.customer.create({
        data: {
          tenantId,
          name: lead.name,
          phone: lead.phone,
          whatsapp: lead.whatsapp,
          email: lead.email,
          tags: ['lead'],
        },
        select: { id: true },
      }));

    await prisma.lead.update({
      where: { id: lead.id, tenantId },
      data: { customerId: customer.id },
    });

    // Enrich existing customer records when webhook/manual lead brought data
    // that was missing before.
    if (existing && (!existing.email || !existing.whatsapp)) {
      await prisma.customer
        .update({
          where: { id: existing.id },
          data: {
            ...(existing.email ? {} : { email: lead.email }),
            ...(existing.whatsapp ? {} : { whatsapp: lead.whatsapp }),
          },
        })
        .catch(() => undefined);
    }

    return customer.id;
  }

  /**
   * `Lead.utmCampaign` is a FK to `Campaign.utmName`. Webhooks (and even
   * manual creates) frequently send a brand-new campaign tag — we MUST
   * drop the value when no matching Campaign row exists, otherwise Prisma
   * raises P2003 and the whole lead would be lost. The original tag is
   * still preserved on `notes` via `formatWebhookNotes`.
   */
  private async resolveCampaignReference(
    tenantId: string,
    utmCampaign?: string | null,
  ): Promise<string | null> {
    if (!utmCampaign) return null;
    const found = await prisma.campaign.findFirst({
      where: { tenantId, utmName: utmCampaign },
      select: { utmName: true },
    });
    return found?.utmName ?? null;
  }

  /**
   * For webhook leads we opportunistically create (or reuse) a Customer row
   * matched by phone — gives us a clean customer timeline from day 1.
   */
  private async upsertCustomerFromLead(
    tenantId: string,
    payload: NormalizedLeadPayload,
  ): Promise<string | null> {
    if (!payload.phone) return null;
    const existing = await prisma.customer.findFirst({
      where: { tenantId, phone: payload.phone },
      select: { id: true },
    });
    if (existing) return existing.id;

    const created = await prisma.customer
      .create({
        data: {
          tenantId,
          name: payload.name,
          phone: payload.phone,
          whatsapp: payload.whatsapp,
          email: payload.email,
          tags: ['webhook'],
        },
        select: { id: true },
      })
      .catch((err: Error) => {
        logger.warn('failed to create customer from lead webhook', {
          tenantId,
          error: err.message,
        });
        return null;
      });
    return created?.id ?? null;
  }

  /** Constant-time compare to avoid timing-attack on webhook token check. */
  private safeEqual(a: string, b: string): boolean {
    try {
      const ab = Buffer.from(a);
      const bb = Buffer.from(b);
      if (ab.length !== bb.length) return false;
      return crypto.timingSafeEqual(ab, bb);
    } catch {
      return false;
    }
  }

  private formatWebhookNotes(payload: NormalizedLeadPayload): string {
    const lines: string[] = [];
    if (payload.notes) lines.push(payload.notes);
    if (payload.metadata && Object.keys(payload.metadata).length) {
      lines.push('--- webhook metadata ---');
      for (const [k, v] of Object.entries(payload.metadata)) {
        lines.push(`${k}: ${typeof v === 'object' ? JSON.stringify(v) : String(v)}`);
      }
    }
    if (payload.externalId) lines.push(`externalId: ${payload.externalId}`);
    return lines.join('\n');
  }

  private mergeNotes(existing: string | null, payload: NormalizedLeadPayload): string {
    const fresh = this.formatWebhookNotes(payload);
    if (!existing) return fresh;
    return `${existing}\n--- new webhook hit @ ${new Date().toISOString()} ---\n${fresh}`;
  }

  /**
   * Best-effort: trigger a tenant-specific n8n workflow when a new lead lands.
   * The workflow's webhookUrl lives on `Automation` rows; when no automation
   * is configured we silently no-op so the API path never blocks ingestion.
   */
  private async fireLeadCreatedAutomation(tenantId: string, lead: Lead): Promise<void> {
    await this.fireAutomation(tenantId, 'NEW_LEAD', {
      leadId: lead.id,
      source: lead.source,
      assigneeId: lead.assigneeId,
      vehicleId: lead.vehicleId,
      name: lead.name,
      phone: lead.phone,
      email: lead.email,
      interest: lead.interest,
      utm: {
        source: lead.utmSource,
        medium: lead.utmMedium,
        campaign: lead.utmCampaign,
      },
      createdAt: lead.createdAt,
    });
  }

  private async fireLeadStatusChangedAutomation(
    tenantId: string,
    lead: Lead,
    previousStatus: LeadStatus,
  ): Promise<void> {
    await this.fireAutomation(tenantId, 'LEAD_STATUS_CHANGED', {
      leadId: lead.id,
      from: previousStatus,
      to: lead.status,
      assigneeId: lead.assigneeId,
      updatedAt: lead.updatedAt,
    });
  }

  /**
   * Fan-out helper: looks up every active automation listening to `trigger`
   * for this tenant and POSTs the payload to each `n8nWebhookUrl`. Failures
   * are logged (so an operator can replay via n8n) but never propagated —
   * the calling business path must remain unaffected.
   */
  private async fireAutomation(
    tenantId: string,
    trigger: AutomationTrigger,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const automations = await prisma.automation.findMany({
      where: { tenantId, isActive: true, trigger },
      select: { id: true, name: true, n8nWebhookUrl: true },
    });

    await Promise.allSettled(
      automations
        .filter((a) => Boolean(a.n8nWebhookUrl))
        .map(async (a) => {
          try {
            await n8nClient.triggerWebhook(a.n8nWebhookUrl as string, {
              trigger,
              tenantId,
              automationId: a.id,
              payload,
            });
            await prisma.automation.update({
              where: { id: a.id },
              data: { executedCount: { increment: 1 }, lastRunAt: new Date() },
            });
          } catch (err) {
            logger.warn('automation webhook failed', {
              automationId: a.id,
              tenantId,
              trigger,
              error: (err as Error).message,
            });
            await prisma.automationLog
              .create({
                data: {
                  automationId: a.id,
                  status: 'error',
                  details: {
                    error: (err as Error).message,
                    payload: JSON.parse(JSON.stringify(payload)) as Prisma.InputJsonValue,
                  } as Prisma.InputJsonValue,
                },
              })
              .catch(() => undefined);
          }
        }),
    );
  }
}

export const leadService = new LeadService();
