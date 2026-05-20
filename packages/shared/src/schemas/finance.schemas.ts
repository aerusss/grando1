import { z } from 'zod';

export const transactionTypeEnum = z.enum(['INCOME', 'EXPENSE']);
export const paymentStatusEnum = z.enum(['PENDING', 'PAID', 'OVERDUE', 'CANCELLED', 'PARTIAL']);

export const CreateTransactionSchema = z.object({
  type: transactionTypeEnum,
  category: z.string().min(1, 'Categoria obrigatória'),
  description: z.string().min(1, 'Descrição obrigatória'),
  amount: z.number().positive('Valor deve ser positivo'),
  dueDate: z.string().min(1, 'Data de vencimento obrigatória'),
  vehicleId: z.string().cuid().optional(),
  customerId: z.string().cuid().optional(),
  dealId: z.string().cuid().optional(),
});

export const CashflowQuerySchema = z.object({
  from: z.string(),
  to: z.string(),
});

export const DreQuerySchema = z.object({
  year: z.coerce.number().int().min(2000).max(2100),
});

export type CreateTransactionInput = z.infer<typeof CreateTransactionSchema>;
