import { describe, expect, it } from 'vitest';
import { createCampaignSchema } from './campaign.schema.js';

describe('createCampaignSchema', () => {
  it('accepts valid Meta Ads campaign', () => {
    const parsed = createCampaignSchema.parse({
      name: 'Campanha Civic Março',
      platform: 'META_ADS',
      budget: 5000,
    });
    expect(parsed.platform).toBe('META_ADS');
  });

  it('rejects empty name', () => {
    expect(() =>
      createCampaignSchema.parse({ name: '', platform: 'GOOGLE_ADS' }),
    ).toThrow();
  });
});
