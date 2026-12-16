import { describe, expect, it } from 'vitest';
import { computeCashChange, computeDiscountVnd, computeOrderTotal } from '../pos-calc';

describe('POS calculation helpers', () => {
  it('U1: computes VND discount clamped to [0, subtotal]', () => {
    expect(computeDiscountVnd(100000, 'vnd', null)).toBe(0);
    expect(computeDiscountVnd(100000, 'vnd', -500)).toBe(0);
    expect(computeDiscountVnd(0, 'vnd', 10000)).toBe(0);
    expect(computeDiscountVnd(100000, 'vnd', 25000)).toBe(25000);
    expect(computeDiscountVnd(100000, 'vnd', 150000)).toBe(100000);
  });

  it('computes percentage discount floored and clamped to 100%', () => {
    expect(computeDiscountVnd(100000, 'pct', 10)).toBe(10000);
    expect(computeDiscountVnd(99999, 'pct', 10)).toBe(9999);
    expect(computeDiscountVnd(100000, 'pct', 150)).toBe(100000);
    expect(computeDiscountVnd(100000, 'pct', null)).toBe(0);
  });

  it('computes order total non-negative', () => {
    expect(computeOrderTotal(150000, 25000)).toBe(125000);
    expect(computeOrderTotal(50000, 80000)).toBe(0);
  });

  it('computes cash change only for cash payments >= total', () => {
    expect(computeCashChange('cash', 200000, 125000)).toBe(75000);
    expect(computeCashChange('cash', 125000, 125000)).toBe(0);
    expect(computeCashChange('cash', 100000, 125000)).toBe(0);
    expect(computeCashChange('cash', null, 125000)).toBe(0);
    expect(computeCashChange('transfer', 200000, 125000)).toBe(0);
  });
});
