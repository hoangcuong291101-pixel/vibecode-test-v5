import { describe, expect, it } from 'vitest';
import { createProductSchema } from 'backend/contract';

describe('product-catalog frontend', () => {
  it('U1: validates product payload before submit', () => {
    expect(createProductSchema.safeParse({ name: 'Cà phê', unit: 'gói', salePrice: 50000 }).success).toBe(true);
    expect(createProductSchema.safeParse({ name: '', unit: 'gói', salePrice: 50000 }).success).toBe(false);
  });
});
