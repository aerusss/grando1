import { describe, expect, it } from 'vitest';
import { leadScoreSchema, vehiclePriceSuggestionSchema } from './ai.schema.js';

describe('ai.schema', () => {
  it('validates lead score shape', () => {
    const result = leadScoreSchema.parse({
      score: 80,
      classification: 'HOT',
      reasoning: 'Cliente com budget definido',
      suggestedAction: 'Agendar visita',
      followUpInHours: 4,
    });
    expect(result.classification).toBe('HOT');
  });

  it('rejects invalid vehicle price suggestion', () => {
    expect(() =>
      vehiclePriceSuggestionSchema.parse({
        suggestedPrice: -1,
        minPrice: 100,
        maxPrice: 200,
        marketPosition: 'AT_MARKET',
        reasoning: 'x',
      }),
    ).toThrow();
  });
});
