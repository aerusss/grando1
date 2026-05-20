import { z } from 'zod';
import { leadStatusEnum } from '../leads/lead.schema.js';
import { dealStageEnum } from '../deals/deal.schema.js';

export const pipelineModeEnum = z.enum(['leads', 'deals']);

export const pipelineQuerySchema = z.object({
  mode: pipelineModeEnum.default('leads'),
  /** how many cards to load per column (the UI lazy-loads the rest) */
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  storeId: z.string().cuid().optional(),
  assigneeId: z
    .union([z.literal('me'), z.literal('unassigned'), z.string().cuid()])
    .optional(),
  search: z.string().max(120).optional(),
  source: z.string().max(40).optional(),
});

export const moveLeadSchema = z.object({
  mode: z.literal('leads'),
  itemId: z.string().cuid(),
  toStatus: leadStatusEnum,
  reason: z.string().max(500).optional(),
});

export const moveDealSchema = z.object({
  mode: z.literal('deals'),
  itemId: z.string().cuid(),
  toStage: dealStageEnum,
  reason: z.string().max(500).optional(),
});

export const moveCardSchema = z.discriminatedUnion('mode', [moveLeadSchema, moveDealSchema]);
