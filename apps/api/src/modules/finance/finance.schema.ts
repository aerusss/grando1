import { z } from 'zod';

export const transactionTypeEnum = z.enum(['INCOME', 'EXPENSE']);
export const paymentStatusEnum = z.enum(['PENDING', 'PAID', 'OVERDUE', 'CANCELLED', 'PARTIAL']);

const decimalString = z
  .union([z.string(), z.number()])
  .transform((v) => (typeof v === 'number' ? v.toString() : v));

export const createTransactionSchema = z.object({
  type: transactionTypeEnum,
  category: z.string().min(1).max(80),
  description: z.string().min(1).max(500),
  amount: decimalString,
  dueDate: z.coerce.date(),
  vehicleId: z.string().cuid().optional(),
  customerId: z.string().cuid().optional(),
  dealId: z.string().cuid().optional(),
  notes: z.string().max(2000).optional(),
});

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  type: transactionTypeEnum.optional(),
  status: paymentStatusEnum.optional(),
  from: z.coerce.date().optional(),
  to: z.coerce.date().optional(),
});

export const cashflowQuerySchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
});

export const dreQuerySchema = z.object({
  year: z.coerce.number().int().min(2020).max(2100).optional(),
});

export const idParamSchema = z.object({ id: z.string().cuid() });
