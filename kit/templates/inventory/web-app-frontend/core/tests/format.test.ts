import { describe, expect, it } from 'vitest';
import { formatDateRange, formatDateTimeVn, formatPhone, formatQty, formatVnd } from '../utils/format';

describe('format utils', () => {
  it('formats VND amounts in vi-VN with đ symbol', () => {
    expect(formatVnd(0)).toBe('0 ₫');
    expect(formatVnd(1250000)).toBe('1.250.000 ₫');
    expect(formatVnd(-45000)).toBe('-45.000 ₫');
  });

  it('formats quantity with unit', () => {
    expect(formatQty(12, 'gói')).toBe('12 gói');
    expect(formatQty(0, 'chai')).toBe('0 chai');
  });

  it('formats Vietnamese phone numbers', () => {
    expect(formatPhone('0912345678')).toBe('0912 345 678');
    expect(formatPhone('02838221234')).toBe('0283 822 1234');
    expect(formatPhone('')).toBe('');
  });

  it('formats UTC ISO timestamp in Vietnam time (UTC+7)', () => {
    expect(formatDateTimeVn('2026-12-09T07:30:00.000Z')).toBe('09/12/2026 14:30');
  });

  it('formats date range without em-dash', () => {
    expect(formatDateRange('2026-12-02', '2026-12-08')).toBe('02/12/2026 đến 08/12/2026');
  });
});
