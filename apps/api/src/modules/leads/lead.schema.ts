import { z } from 'zod';

export const leadSourceEnum = z.enum([
  'META_ADS',
  'GOOGLE_ADS',
  'OLX',
  'WEBMOTORS',
  'INSTAGRAM',
  'FACEBOOK_ORGANIC',
  'WHATSAPP',
  'WEBSITE',
  'REFERRAL',
  'WALK_IN',
  'PHONE',
  'EMAIL',
  'ICARROS',
  'MERCADO_LIVRE',
  'OTHER',
]);

export const leadStatusEnum = z.enum([
  'NEW',
  'CONTACTED',
  'QUALIFIED',
  'NEGOTIATING',
  'PROPOSAL_SENT',
  'WON',
  'LOST',
  'ARCHIVED',
]);

export const interactionTypeEnum = z.enum([
  'CALL',
  'WHATSAPP',
  'EMAIL',
  'VISIT',
  'NOTE',
  'SCHEDULE',
  'PROPOSAL',
]);

/**
 * Allowed status transitions. Anything not listed throws 400 in the service.
 * We keep this deliberately permissive — sales reps need flexibility — but
 * still block nonsense like ARCHIVED → NEW or WON → NEW.
 */
export const STATUS_TRANSITIONS: Record<z.infer<typeof leadStatusEnum>, z.infer<typeof leadStatusEnum>[]> = {
  NEW:           ['CONTACTED', 'QUALIFIED', 'LOST', 'ARCHIVED'],
  CONTACTED:     ['QUALIFIED', 'NEGOTIATING', 'LOST', 'ARCHIVED'],
  QUALIFIED:     ['NEGOTIATING', 'PROPOSAL_SENT', 'LOST', 'ARCHIVED'],
  NEGOTIATING:   ['PROPOSAL_SENT', 'WON', 'LOST', 'ARCHIVED'],
  PROPOSAL_SENT: ['WON', 'LOST', 'NEGOTIATING', 'ARCHIVED'],
  WON:           ['ARCHIVED'],
  LOST:          ['ARCHIVED', 'NEW'],
  ARCHIVED:      ['NEW'],
};

const decimalString = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === 'number' ? v.toString() : v))
  .refine((v) => !Number.isNaN(Number(v)), 'Must be a number');

/** Brazilian phone normalizer — keeps digits + leading +; rejects empties. */
const phoneSchema = z
  .string()
  .min(8, 'phone is too short')
  .max(20)
  .transform((v) => v.replace(/[^\d+]/g, ''));

// ---------- CRUD (authenticated) ----------

export const createLeadSchema = z.object({
  name: z.string().min(1).max(120),
  email: z.string().email().max(160).optional(),
  phone: phoneSchema,
  whatsapp: phoneSchema.optional(),
  source: leadSourceEnum,
  interest: z.string().max(2000).optional(),
  budget: decimalString.optional(),
  notes: z.string().max(5000).optional(),
  storeId: z.string().cuid().optional(),
  vehicleId: z.string().cuid().optional(),
  customerId: z.string().cuid().optional(),
  assigneeId: z.string().cuid().optional(),
  utmSource: z.string().max(120).optional(),
  utmMedium: z.string().max(120).optional(),
  utmCampaign: z.string().max(120).optional(),
  utmTerm: z.string().max(120).optional(),
  utmContent: z.string().max(120).optional(),
  nextFollowUp: z.coerce.date().optional(),
  /** When false, the service does NOT run round-robin auto-assignment. */
  autoAssign: z.boolean().default(true),
});

export const updateLeadSchema = createLeadSchema
  .partial()
  .omit({ autoAssign: true })
  .extend({
    score: z.coerce.number().int().min(0).max(100).optional(),
  });

export const listLeadsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(120).optional(),
  status: leadStatusEnum.optional(),
  source: leadSourceEnum.optional(),
  assigneeId: z
    .union([z.literal('me'), z.literal('unassigned'), z.string().cuid()])
    .optional(),
  vehicleId: z.string().cuid().optional(),
  storeId: z.string().cuid().optional(),
  archived: z
    .union([z.literal('true'), z.literal('false')])
    .transform((v) => v === 'true')
    .optional(),
  createdFrom: z.coerce.date().optional(),
  createdTo: z.coerce.date().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'score', 'nextFollowUp']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const changeStatusSchema = z.object({
  status: leadStatusEnum,
  reason: z.string().max(500).optional(),
});

export const assignSchema = z.object({
  assigneeId: z.string().cuid().nullable(),
});

export const createLeadInteractionSchema = z.object({
  type: interactionTypeEnum,
  channel: z.string().max(40).optional(),
  subject: z.string().max(160).optional(),
  content: z.string().min(1).max(5000),
  duration: z.coerce.number().int().min(0).optional(),
  scheduledAt: z.coerce.date().optional(),
  completedAt: z.coerce.date().optional(),
});

export const idParamSchema = z.object({ id: z.string().cuid() });

// ---------- Webhook (public) ----------

/**
 * Contract the n8n layer must respect when POSTing to
 * `POST /webhooks/leads/:source`. Vendor-specific transformation happens
 * upstream — the AutoCRM API only consumes this normalized shape.
 */
export const webhookLeadPayloadSchema = z.object({
  name: z.string().min(1).max(120),
  phone: phoneSchema,
  email: z.string().email().max(160).optional(),
  whatsapp: phoneSchema.optional(),
  interest: z.string().max(2000).optional(),
  budget: z.coerce.number().nonnegative().optional(),
  notes: z.string().max(5000).optional(),
  vehicleId: z.string().cuid().optional(),
  storeId: z.string().cuid().optional(),
  utmSource: z.string().max(120).optional(),
  utmMedium: z.string().max(120).optional(),
  utmCampaign: z.string().max(120).optional(),
  utmTerm: z.string().max(120).optional(),
  utmContent: z.string().max(120).optional(),
  externalId: z.string().max(120).optional(),
  idempotencyKey: z.string().max(160).optional(),
  metadata: z.record(z.unknown()).optional(),
});

/** URL param: `:source` matches the LeadSource enum (case-insensitive). */
export const webhookSourceParamSchema = z.object({
  source: z
    .string()
    .min(1)
    .max(40)
    .transform((v) => v.toUpperCase())
    .pipe(leadSourceEnum),
});

export const rotateWebhookTokenSchema = z.object({
  /** Optional human label, e.g. "n8n-prod" or "zapier-marketing". */
  label: z.string().max(60).optional(),
});
