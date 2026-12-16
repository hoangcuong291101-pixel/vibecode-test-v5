import { describe, expect, it } from 'vitest';
import {
  addDays,
  currentMonthVn,
  daysBetween,
  daysInMonth,
  isValidDateStr,
  monthBuckets,
  parseMonth,
  parsePeriod,
  previousMonth,
  previousPeriod,
  todayVn,
} from '../period';

describe('period service', () => {
  it('todayVn & currentMonthVn format in Asia/Ho_Chi_Minh timezone', () => {
    // 2026-04-01T18:00:00Z is 2026-04-02T01:00:00+07:00
    const dt = new Date('2026-04-01T18:00:00Z');
    expect(todayVn(dt)).toBe('2026-04-02');
    expect(currentMonthVn(dt)).toBe('2026-04');
  });

  it('isValidDateStr validates YYYY-MM-DD, range 2000..2099, and leap years', () => {
    expect(isValidDateStr('2024-02-29')).toBe(true);
    expect(isValidDateStr('2026-02-29')).toBe(false);
    expect(isValidDateStr('2000-01-01')).toBe(true);
    expect(isValidDateStr('2099-12-31')).toBe(true);
    expect(isValidDateStr('1999-12-31')).toBe(false);
    expect(isValidDateStr('2100-01-01')).toBe(false);
    expect(isValidDateStr('2026-13-01')).toBe(false);
    expect(isValidDateStr('2026-04-31')).toBe(false);
    expect(isValidDateStr('2026/04/01')).toBe(false);
  });

  it('addDays and daysBetween handle month/year rollovers', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
    expect(daysBetween('2026-04-01', '2026-04-10')).toBe(9);
    expect(daysBetween('2026-04-10', '2026-04-01')).toBe(-9);
  });

  it('daysInMonth and parseMonth handle leap years and invalid months', () => {
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(parseMonth('2026-04')).toEqual({
      month: '2026-04',
      from: '2026-04-01',
      to: '2026-04-30',
      label: 'Tháng 4/2026',
    });
    expect(() => parseMonth('2026-13')).toThrow('Tháng không hợp lệ.');
    expect(() => parseMonth('1999-12')).toThrow('Tháng không hợp lệ.');
    expect(() => parseMonth('2026-4')).toThrow('Tháng không hợp lệ.');
  });

  it('previousMonth wraps January to December of previous year', () => {
    expect(previousMonth('2026-01')).toBe('2025-12');
    expect(previousMonth('2026-05')).toBe('2026-04');
  });

  it('parsePeriod handles month mode, range mode, and invalid ranges', () => {
    expect(parsePeriod({ month: '2026-04' })).toEqual({
      mode: 'month',
      month: '2026-04',
      from: '2026-04-01',
      to: '2026-04-30',
      label: 'Tháng 4/2026',
    });
    expect(parsePeriod({ from: '2026-04-01', to: '2026-04-15' })).toEqual({
      mode: 'range',
      from: '2026-04-01',
      to: '2026-04-15',
      label: '01/04/2026 – 15/04/2026',
    });
    expect(() => parsePeriod({ from: '2026-04-01' })).toThrow('Khoảng ngày không hợp lệ.');
    expect(() => parsePeriod({ from: '2026-04-10', to: '2026-04-01' })).toThrow('Khoảng ngày không hợp lệ.');
    expect(() => parsePeriod({ from: '2025-01-01', to: '2026-01-02' })).toThrow('Khoảng ngày tối đa 366 ngày.');
  });

  it('previousPeriod computes previous month or equal-span range', () => {
    expect(previousPeriod({ mode: 'month', month: '2026-01', from: '2026-01-01', to: '2026-01-31' })).toEqual({
      from: '2025-12-01',
      to: '2025-12-31',
    });
    expect(previousPeriod({ mode: 'range', from: '2026-04-11', to: '2026-04-20' })).toEqual({
      from: '2026-04-01',
      to: '2026-04-10',
    });
  });

  it('monthBuckets returns chronological buckets ending at endMonthStr', () => {
    const buckets = monthBuckets('2026-02', 3);
    expect(buckets.map((b) => b.month)).toEqual(['2025-12', '2026-01', '2026-02']);
    expect(buckets.map((b) => b.label)).toEqual(['T12', 'T1', 'T2']);
  });
});
