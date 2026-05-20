import { createAnthropic } from '@ai-sdk/anthropic';
import type { LanguageModelV1 } from 'ai';
import { env } from '@autocrm/config';
import { logger } from '../shared/utils/logger.js';
import { BadRequestError } from '../shared/errors/index.js';

/**
 * Single, lazily-initialized Anthropic provider configured from the validated
 * environment. We never call the Anthropic REST API directly — every call MUST
 * go through the Vercel AI SDK (`generateText`, `generateObject`, `streamText`)
 * so that prompts are typed, outputs validated by Zod schemas, and switching
 * providers in the future is a one-line change.
 *
 * Usage:
 *   import { claudeSonnet, claudeOpus } from '@/config/ai';
 *   const { object } = await generateObject({ model: claudeSonnet, schema, ... });
 */

const apiKey = env.ANTHROPIC_API_KEY;

if (!apiKey && env.NODE_ENV === 'production') {
  logger.warn(
    'ANTHROPIC_API_KEY is not set — AI-powered endpoints will fail at runtime.',
  );
}

const anthropic = createAnthropic({
  apiKey: apiKey ?? '',
});

/**
 * Default workhorse model — best cost-benefit ratio. Use for descriptions,
 * lead scoring, chatbot replies, document OCR, and most day-to-day calls.
 */
export const claudeSonnet: LanguageModelV1 = anthropic(env.ANTHROPIC_MODEL_SONNET);

/**
 * Heavy-reasoning model — use sparingly for sales forecasts, deep analytics,
 * weekly reports, and any multi-step reasoning that benefits from extra
 * thinking tokens. Costs more than Sonnet.
 */
export const claudeOpus: LanguageModelV1 = anthropic(env.ANTHROPIC_MODEL_OPUS);

/** Tiny helper to surface a friendly error when AI features are called without a key. */
export function assertAIConfigured(): void {
  if (!apiKey) {
    throw new BadRequestError(
      'AI features are unavailable: set ANTHROPIC_API_KEY to enable Claude.',
      'AI_NOT_CONFIGURED',
    );
  }
}

export const AI_MODELS = {
  sonnet: env.ANTHROPIC_MODEL_SONNET,
  opus: env.ANTHROPIC_MODEL_OPUS,
} as const;
