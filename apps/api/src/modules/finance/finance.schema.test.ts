import { describe, expect, it } from 'vitest';
import { createTransactionSchema, dreQuerySchema } from './finance.schema.js';

describe('finance schemas', () => {
  it('validates transaction create', () => {
    const parsed = createTransactionSchema.parse({
      type: 'INCOME',
      category: 'VEHICLE_SALE',
      description: 'Venda',
      amount: 100000,
      dueDate: new Date().toISOString(),
    });
    expect(parsed.type).toBe('INCOME');
  });

  it('validates DRE query', () => {
    const parsed = dreQuerySchema.parse({ year: 2026 });
    expect(parsed.year).toBe(2026);
  });
});
