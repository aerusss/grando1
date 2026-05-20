import { vi } from 'vitest';

vi.mock('@ai-sdk/anthropic', () => ({
  createAnthropic: () => (model: string) => ({ modelId: model }),
}));

vi.mock('ai', async () => {
  const actual = await vi.importActual<typeof import('ai')>('ai');
  return {
    ...actual,
    generateObject: vi.fn(async ({ schema }: { schema: { parse: (v: unknown) => unknown } }) => ({
      object: schema.parse({
        score: 75,
        classification: 'WARM',
        reasoning: 'test',
        suggestedAction: 'Ligar',
        followUpInHours: 24,
      }),
    })),
  };
});
