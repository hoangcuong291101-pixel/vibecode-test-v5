import { describe, expect, it } from 'vitest';
import { createStockDocSchema } from 'backend/contract';

describe('stock frontend', () => {
  it('U1: validates stock doc lines before submit', () => {
    expect(
      createStockDocSchema.safeParse({
        type: 'in',
        reason: 'purchase',
        lines: [{ productId: 1, qty: 5, unitCost: 10000 }],
      }).success,
    ).toBe(true);
    expect(createStockDocSchema.safeParse({ type: 'in', reason: 'purchase', lines: [] }).success).toBe(false);
  });
});
