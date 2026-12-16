import { describe, expect, it } from 'vitest';
import { addDaysVn, formatVnDate, formatVnDateTime, toVnDate, vnDayRangeToUtc } from '../../utils/vn-time';

describe('vn-time utilities', () => {
  it('converts UTC ISO/Date to VN date (UTC+7)', () => {
    // 2026-03-15T17:00:00.000Z is 2026-03-16 00:00:00 in VN
    expect(toVnDate('2026-03-15T17:00:00.000Z')).toBe('2026-03-16');
    // 2026-03-15T16:59:59.000Z is still 2026-03-15 in VN
    expect(toVnDate('2026-03-15T16:59:59.000Z')).toBe('2026-03-15');
    expect(toVnDate(new Date('2026-01-01T00:00:00.000Z'))).toBe('2026-01-01');
  });

  it('formats YYYY-MM-DD to DD/MM/YYYY and falls back on malformed input', () => {
    expect(formatVnDate('2026-03-05')).toBe('05/03/2026');
    expect(formatVnDate('invalid')).toBe('invalid');
  });

  it('formats UTC ISO timestamp to VN DD/MM/YYYY HH:mm', () => {
    expect(formatVnDateTime('2026-03-15T17:05:00.000Z')).toBe('16/03/2026 00:05');
    expect(formatVnDateTime('2026-03-15T02:30:00.000Z')).toBe('15/03/2026 09:30');
  });

  it('adds and subtracts VN calendar days across month/year boundaries', () => {
    expect(addDaysVn('2026-03-31', 1)).toBe('2026-04-01');
    expect(addDaysVn('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDaysVn('2024-02-28', 1)).toBe('2024-02-29'); // leap year
  });

  it('converts VN inclusive day range to half-open UTC ISO range', () => {
    expect(vnDayRangeToUtc('2026-03-01', '2026-03-01')).toEqual({
      startUtc: '2026-02-28T17:00:00.000Z',
      endUtc: '2026-03-01T17:00:00.000Z',
    });
    expect(vnDayRangeToUtc('2026-03-01', '2026-03-10')).toEqual({
      startUtc: '2026-02-28T17:00:00.000Z',
      endUtc: '2026-03-10T17:00:00.000Z',
    });
  });
});
