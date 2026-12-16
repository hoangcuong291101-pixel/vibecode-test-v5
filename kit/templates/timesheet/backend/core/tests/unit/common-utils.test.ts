import { describe, expect, it } from 'vitest';
import { addDays, addMonths, datesBetween, dow, isDate, isStamp, isTime, vnLong, weekStart } from '../../pure/timesheet/dates';
import { durText, fmtH, initials, money, moneySigned, parseDecimal, parseMoney } from '../../pure/timesheet/format';
import { lengthOf } from '../../pure/utils/text';

describe('dates', () => {
  it('moves across months, years and leap days', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(datesBetween('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(datesBetween('2026-12-02', '2026-12-01')).toEqual([]);
  });
  it('counts weeks from Monday', () => {
    expect(dow('2026-12-07')).toBe(0);
    expect(dow('2026-12-13')).toBe(6);
    expect(weekStart('2026-12-09')).toBe('2026-12-07');
    expect(vnLong('2026-12-09')).toBe('Thứ Tư, 09/12/2026');
  });
  it.each([['2026-02-29', false], ['2028-02-29', true], ['2026-13-01', false], ['26-12-01', false], ['2026-12-01', true]])('isDate(%s) = %s', (value, ok) => {
    expect(isDate(value)).toBe(ok);
  });
  it('checks times and stamps', () => {
    expect([isTime('00:00'), isTime('23:59'), isTime('24:00'), isTime('7:00')]).toEqual([true, true, false, false]);
    expect([isStamp('2026-12-09T08:15'), isStamp('2026-12-09 08:15'), isStamp('2026-12-32T08:15')]).toEqual([true, false, false]);
  });
});

describe('format (features/money-vnd.md)', () => {
  it.each([['1.250.000', 1250000], ['1,250,000 đ', 1250000], ['50k', 50000], ['2tr', 2000000], ['1250000', 1250000], ['-500.000', -500000]])('parses %s', (raw, value) => {
    expect(parseMoney(raw)).toBe(value);
  });
  it.each(['1,5', '1.250.000,5', 'abc', '', '12.34'])('refuses %s', raw => expect(parseMoney(raw)).toBeNull());
  it('formats money, hours and durations', () => {
    expect(money(1250000)).toBe('1.250.000 đ');
    expect(money(-20000)).toBe('−20.000 đ');
    expect(moneySigned(0)).toBe('+0 đ');
    expect(fmtH(444)).toBe('7,4');
    expect(durText(75)).toBe('1 giờ 15 phút');
    expect(durText(12)).toBe('12 phút');
    expect(initials('Nguyễn Thị Lan')).toBe('TL');
    expect(initials('Admin')).toBe('A');
    expect([parseDecimal('1,5'), parseDecimal('2'), parseDecimal('x'), parseDecimal('')]).toEqual([1.5, 2, null, null]);
  });
});

describe('text', () => {
  it('counts Unicode code points in lengthOf', () => {
    expect(lengthOf('')).toBe(0);
    expect(lengthOf('abc')).toBe(3);
    expect(lengthOf('Nguyễn Thị Lan')).toBe(14);
    expect(lengthOf('👋👍')).toBe(2);
    expect('👋👍'.length).toBe(4);
  });
});
