import { describe, expect, it } from 'vitest';
import { createAutomationSchema, internalTriggerSchema } from './automation.schema.js';

describe('automation schemas', () => {
  it('validates create automation', () => {
    const parsed = createAutomationSchema.parse({
      name: 'Welcome',
      trigger: 'NEW_LEAD',
      isActive: true,
    });
    expect(parsed.name).toBe('Welcome');
  });

  it('validates internal n8n trigger payload', () => {
    const parsed = internalTriggerSchema.parse({
      tenantId: 'cm4h2k8x00000l8048q8q8q8q8',
      trigger: 'DEAL_STAGE_CHANGED',
      entityId: 'deal-1',
      payload: { stage: 'WON' },
    });
    expect(parsed.trigger).toBe('DEAL_STAGE_CHANGED');
  });
});
