import { z } from 'zod';

export const dealStageEnum = z.enum([
  'INITIAL_CONTACT',
  'TEST_DRIVE',
  'NEGOTIATION',
  'FINANCING_ANALYSIS',
  'CONTRACT',
  'DELIVERY',
  'WON',
  'LOST',
]);

/**
 * Allowed Deal stage transitions. WON and LOST are terminal — once you reach
 * them the only way back into the funnel is via `POST /deals/:id/reopen`
 * (Sprint 3). Returning to a previous stage is allowed up to NEGOTIATION,
 * which lets reps "undo" mistakes without escalating to an admin.
 */
export const DEAL_STAGE_TRANSITIONS: Record<
  z.infer<typeof dealStageEnum>,
  z.infer<typeof dealStageEnum>[]
> = {
  INITIAL_CONTACT:    ['TEST_DRIVE', 'NEGOTIATION', 'LOST'],
  TEST_DRIVE:         ['NEGOTIATION', 'INITIAL_CONTACT', 'LOST'],
  NEGOTIATION:        ['FINANCING_ANALYSIS', 'CONTRACT', 'TEST_DRIVE', 'LOST'],
  FINANCING_ANALYSIS: ['CONTRACT', 'NEGOTIATION', 'LOST'],
  CONTRACT:           ['DELIVERY', 'FINANCING_ANALYSIS', 'LOST'],
  DELIVERY:           ['WON', 'CONTRACT', 'LOST'],
  WON:                [],
  LOST:               [],
};

const decimalString = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === 'number' ? v.toString() : v))
  .refine((v) => !Number.isNaN(Number(v)), 'Must be a number');

export const createDealSchema = z
  .object({
    leadId: z.string().cuid(),
    salePrice: decimalString,
    discount: decimalString.optional(),
    tradeInVehicle: z.string().max(160).optional(),
    tradeInValue: decimalString.optional(),
    paymentMethod: z.string().max(40).optional(),
    financingBank: z.string().max(120).optional(),
    financingRate: decimalString.optional(),
    installments: z.coerce.number().int().min(1).max(120).optional(),
    downPayment: decimalString.optional(),
    notes: z.string().max(5000).optional(),
    /**
     * Optional commission rate (percent). Defaults to tenant setting
     * (`Tenant.settings.commissionRatePercent`) or to 1% if absent.
     */
    commissionRate: decimalString.optional(),
  })
  .strict();

export const updateDealSchema = createDealSchema
  .partial()
  .omit({ leadId: true })
  .extend({
    notes: z.string().max(5000).optional(),
  });

export const moveDealStageSchema = z.object({
  stage: dealStageEnum,
  reason: z.string().max(500).optional(),
});

export const closeDealSchema = z.object({
  outcome: z.enum(['WON', 'LOST']),
  lostReason: z.string().max(500).optional(),
  contractUrl: z.string().url().optional(),
});

export const listDealsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(120).optional(),
  stage: dealStageEnum.optional(),
  assigneeId: z
    .union([z.literal('me'), z.literal('unassigned'), z.string().cuid()])
    .optional(),
  customerId: z.string().cuid().optional(),
  vehicleId: z.string().cuid().optional(),
  createdFrom: z.coerce.date().optional(),
  createdTo: z.coerce.date().optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'salePrice', 'closedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const idParamSchema = z.object({ id: z.string().cuid() });
