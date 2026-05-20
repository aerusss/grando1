import { z } from 'zod';

export const customerTypeEnum = z.enum(['INDIVIDUAL', 'COMPANY']);

export const interactionTypeEnum = z.enum([
  'CALL',
  'WHATSAPP',
  'EMAIL',
  'VISIT',
  'NOTE',
  'SCHEDULE',
  'PROPOSAL',
]);

const phoneSchema = z
  .string()
  .min(8, 'Phone too short')
  .max(20, 'Phone too long');

function validateCpfCnpj(v: string): boolean {
  const digits = v.replace(/\D/g, '');
  if (digits.length === 11) {
    if (/^(\d)\1{10}$/.test(digits)) return false;
    return true;
  }
  if (digits.length === 14) return true;
  return false;
}

export const createCustomerSchema = z.object({
  name: z.string().min(2).max(120),
  cpfCnpj: z
    .string()
    .max(20)
    .optional()
    .refine((v) => !v || validateCpfCnpj(v), 'CPF/CNPJ inválido'),
  email: z.string().email().toLowerCase().optional(),
  phone: phoneSchema,
  whatsapp: phoneSchema.optional(),
  birthDate: z.coerce.date().optional(),
  address: z.string().max(200).optional(),
  city: z.string().max(80).optional(),
  state: z.string().max(40).optional(),
  zip: z.string().max(15).optional(),
  type: customerTypeEnum.default('INDIVIDUAL'),
  tags: z.array(z.string().max(40)).max(20).default([]),
  notes: z.string().max(5000).optional(),
});

export const updateCustomerSchema = createCustomerSchema.partial().extend({
  isActive: z.boolean().optional(),
});

export const listCustomersQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  search: z.string().max(120).optional(),
  type: customerTypeEnum.optional(),
  tag: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  isActive: z
    .union([z.literal('true'), z.literal('false')])
    .transform((v) => v === 'true')
    .optional(),
  sortBy: z.enum(['createdAt', 'name', 'updatedAt']).default('createdAt'),
  sortOrder: z.enum(['asc', 'desc']).default('desc'),
});

export const createInteractionSchema = z.object({
  type: interactionTypeEnum,
  channel: z.string().max(40).optional(),
  subject: z.string().max(160).optional(),
  content: z.string().min(1).max(5000),
  duration: z.coerce.number().int().min(0).optional(),
  scheduledAt: z.coerce.date().optional(),
  completedAt: z.coerce.date().optional(),
});

export const idParamSchema = z.object({ id: z.string().cuid() });
