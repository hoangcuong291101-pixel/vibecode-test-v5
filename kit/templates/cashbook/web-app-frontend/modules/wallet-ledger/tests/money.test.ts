import { describe, expect, it } from 'vitest';
import { formatMoney, formatMoneyShort, formatNumberVi, parseMoney } from '../money';

describe('money utils', () => {
  it('U4: formats Vietnamese numbers and VND amounts', () => {
    expect(formatNumberVi(1250000)).toBe('1.250.000');
    expect(formatNumberVi(0)).toBe('0');
    expect(formatMoney(1250000)).toBe('1.250.000 đ');
    expect(formatMoney(-350000)).toBe('-350.000 đ');
    expect(formatMoney(0)).toBe('0 đ');
  });

  it('formats short amounts including <1000 and negative values', () => {
    expect(formatMoneyShort(500)).toBe('500 đ');
    expect(formatMoneyShort(-500)).toBe('-500 đ');
    expect(formatMoneyShort(950000)).toBe('950 N');
    expect(formatMoneyShort(-1200000)).toBe('-1,2 Tr');
    expect(formatMoneyShort(1200000)).toBe('1,2 Tr');
    expect(formatMoneyShort(3400000000)).toBe('3,4 Tỷ');
  });

  it('parses money inputs including space grouping, k/tr shortcuts, and invalid inputs', () => {
    expect(parseMoney('1.250.000')).toBe(1250000);
    expect(parseMoney('1,250,000 đ')).toBe(1250000);
    expect(parseMoney('1 250 000')).toBe(1250000);
    expect(parseMoney('50k')).toBe(50000);
    expect(parseMoney('2tr')).toBe(2000000);
    expect(parseMoney('-350000')).toBe(-350000);
    expect(parseMoney('')).toBeNull();
    expect(parseMoney('đ')).toBeNull();
    expect(parseMoney('-')).toBeNull();
    expect(parseMoney('abc')).toBeNull();
    expect(parseMoney('1,5')).toBeNull();
    expect(parseMoney('1.5.a')).toBeNull();
  });
});
