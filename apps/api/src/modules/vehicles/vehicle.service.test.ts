import { describe, expect, it } from 'vitest';

function calculateMargin(purchasePrice: number, salePrice: number, expenses: number): number {
  if (purchasePrice <= 0) return 0;
  const margin = ((salePrice - purchasePrice - expenses) / purchasePrice) * 100;
  return Number(margin.toFixed(2));
}

describe('vehicle margin calculation', () => {
  it('computes positive margin', () => {
    expect(calculateMargin(80000, 100000, 2000)).toBe(22.5);
  });

  it('returns zero for invalid purchase', () => {
    expect(calculateMargin(0, 100000, 0)).toBe(0);
  });
});
