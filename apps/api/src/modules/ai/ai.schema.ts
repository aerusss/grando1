import { z } from 'zod';

export const leadScoreSchema = z.object({
  score: z.number().min(0).max(100).describe('Lead quality score 0-100'),
  classification: z.enum(['HOT', 'WARM', 'COLD']),
  reasoning: z.string().max(2000),
  suggestedAction: z.string().max(500),
  followUpInHours: z.number().int().min(1).max(168),
});

export type LeadScoreResult = z.infer<typeof leadScoreSchema>;

export const vehiclePriceSuggestionSchema = z.object({
  suggestedPrice: z.number().positive(),
  minPrice: z.number().positive(),
  maxPrice: z.number().positive(),
  marketPosition: z.enum(['BELOW_MARKET', 'AT_MARKET', 'ABOVE_MARKET']),
  reasoning: z.string().max(2000),
});

export type VehiclePriceSuggestion = z.infer<typeof vehiclePriceSuggestionSchema>;

export const leadSummarySchema = z.object({
  summary: z.string().max(3000),
  keyPoints: z.array(z.string().max(300)).max(8),
  risks: z.array(z.string().max(300)).max(5),
});

export type LeadSummaryResult = z.infer<typeof leadSummarySchema>;

export const nextBestActionSchema = z.object({
  action: z.string().max(200),
  channel: z.enum(['WHATSAPP', 'CALL', 'EMAIL', 'VISIT', 'WAIT']),
  priority: z.enum(['HIGH', 'MEDIUM', 'LOW']),
  rationale: z.string().max(1000),
  suggestedMessage: z.string().max(1000).optional(),
});

export type NextBestActionResult = z.infer<typeof nextBestActionSchema>;
