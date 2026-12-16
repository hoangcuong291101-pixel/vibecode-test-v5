import { describe, expect, it } from 'vitest';
import {
  addMonthsToDate,
  currentMonthVn,
  formatDateVi,
  formatDayHeader,
  monthLabel,
  shiftMonth,
  todayVn,
  yesterdayVn,
} from '../period';

describe('period utils', () => {
  it('returns todayVn, yesterdayVn, and currentMonthVn in YYYY-MM-DD / YYYY-MM', () => {
    const today = todayVn();
    const yesterday = yesterdayVn();
    const month = currentMonthVn();
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(yesterday).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(yesterday < today).toBe(true);
    expect(month).toBe(today.slice(0, 7));
  });

  it('formats Vietnamese dates, day headers, and month labels with fallback on invalid strings', () => {
    expect(formatDateVi('2026-12-08')).toBe('08/12/2026');
    expect(formatDateVi('invalid')).toBe('invalid');
    expect(formatDayHeader('2026-12-08')).toBe('Thứ Ba, 08/12/2026');
    expect(formatDayHeader('bad')).toBe('bad');
    expect(monthLabel('2026-12')).toBe('Tháng 12/2026');
    expect(monthLabel('bad')).toBe('bad');
  });

  it('shifts months across year boundaries', () => {
    expect(shiftMonth('2026-01', -1)).toBe('2025-12');
    expect(shiftMonth('2026-12', 1)).toBe('2027-01');
  });

  it('addMonthsToDate clamps end-of-month days (e.g. Jan 31 -> Feb 28/29)', () => {
    expect(addMonthsToDate('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonthsToDate('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonthsToDate('2026-11-15', 2)).toBe('2027-01-15');
  });
});
