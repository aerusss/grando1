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

export const CreateDealSchema = z.object({
  leadId: z.string().cuid(),
  customerId: z.string().cuid(),
  vehicleId: z.string().cuid(),
  assigneeId: z.string().cuid(),
  salePrice: z.number().positive(),
  discount: z.number().min(0).optional(),
  notes: z.string().max(2000).optional(),
});

export const MoveDealStageSchema = z.object({
  stage: dealStageEnum,
  reason: z.string().max(500).optional(),
});

export type CreateDealInput = z.infer<typeof CreateDealSchema>;
