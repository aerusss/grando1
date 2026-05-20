import { z } from 'zod';

const cpfRegex = /^\d{3}\.?\d{3}\.?\d{3}-?\d{2}$/;
const cnpjRegex = /^\d{2}\.?\d{3}\.?\d{3}\/?\d{4}-?\d{2}$/;

export const customerTypeEnum = z.enum(['INDIVIDUAL', 'COMPANY']);

export const CreateCustomerSchema = z
  .object({
    name: z.string().min(2, 'Nome obrigatório'),
    type: customerTypeEnum.default('INDIVIDUAL'),
    cpfCnpj: z.string().optional().or(z.literal('')),
    email: z.string().email('Email inválido').optional().or(z.literal('')),
    phone: z
      .string()
      .regex(/^\(?[1-9]{2}\)? ?(?:9[1-9]|[2-8])[0-9]{3}-?[0-9]{4}$/, 'Telefone inválido'),
    whatsapp: z.string().optional(),
    city: z.string().optional(),
    state: z.string().length(2).optional().or(z.literal('')),
    notes: z.string().max(2000).optional(),
    tags: z.array(z.string()).default([]),
  })
  .superRefine((data, ctx) => {
    if (!data.cpfCnpj) return;
    const digits = data.cpfCnpj.replace(/\D/g, '');
    if (data.type === 'INDIVIDUAL' && digits.length !== 11 && !cpfRegex.test(data.cpfCnpj)) {
      ctx.addIssue({ code: 'custom', message: 'CPF inválido', path: ['cpfCnpj'] });
    }
    if (data.type === 'COMPANY' && digits.length !== 14 && !cnpjRegex.test(data.cpfCnpj)) {
      ctx.addIssue({ code: 'custom', message: 'CNPJ inválido', path: ['cpfCnpj'] });
    }
  });

export const CustomerFiltersSchema = z.object({
  search: z.string().optional(),
  type: customerTypeEnum.optional(),
  city: z.string().optional(),
  page: z.coerce.number().default(1),
  limit: z.coerce.number().default(20),
});

export type CreateCustomerInput = z.infer<typeof CreateCustomerSchema>;
