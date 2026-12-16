import { describe, expect, it } from 'vitest';
import { allocateDiscount } from '../allocate-discount';

describe('allocateDiscount', () => {
  it('R1: splits 10001 across 3 equal lines and puts remainder on first largest line', () => {
    const res = allocateDiscount([100000, 100000, 100000], 10001);
    expect(res).toEqual([3335, 3333, 3333]);
    expect(res.reduce((a, b) => a + b, 0)).toBe(10001);
  });

  it('R1: handles full discount equal to subtotal', () => {
    const res = allocateDiscount([50000, 120000], 170000);
    expect(res).toEqual([50000, 120000]);
  });

  it('R1: handles single line and zero discount', () => {
    expect(allocateDiscount([80000], 15000)).toEqual([15000]);
    expect(allocateDiscount([80000, 40000], 0)).toEqual([0, 0]);
  });
});
