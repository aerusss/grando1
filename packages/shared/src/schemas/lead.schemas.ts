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

export const CreateLeadSchema = z.object({
  name: z.string().min(2, 'Nome mínimo 2 caracteres'),
  email: z.string().email('Email inválido').optional().or(z.literal('')),
  phone: z
    .string()
    .regex(/^\(?[1-9]{2}\)? ?(?:9[1-9]|[2-8])[0-9]{3}-?[0-9]{4}$/, 'Telefone inválido'),
  whatsapp: z.string().optional(),
  source: leadSourceEnum,
  interest: z.string().optional(),
  budget: z.number().min(0).optional(),
  vehicleId: z.string().cuid().optional(),
  notes: z.string().max(1000).optional(),
});

export const LeadFiltersSchema = z.object({
  status: leadStatusEnum.optional(),
  source: z.string().optional(),
  assigneeId: z.string().cuid().optional(),
  aiClassification: z.enum(['HOT', 'WARM', 'COLD']).optional(),
  dateFrom: z.string().optional(),
  dateTo: z.string().optional(),
  search: z.string().optional(),
  grouped: z.coerce.boolean().default(false),
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
});

export type CreateLeadFormInput = z.infer<typeof CreateLeadSchema>;
export type LeadFilters = z.infer<typeof LeadFiltersSchema>;
