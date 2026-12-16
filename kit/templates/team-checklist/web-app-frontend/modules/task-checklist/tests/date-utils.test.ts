import { afterEach, describe, expect, it, vi } from 'vitest';
import { addDays, diffDays, dueInfo, relativeTime, todayDate, todayText } from '../components/date-utils';

afterEach(() => vi.useRealTimers());

it('uses the date in Vietnam when UTC has not reached midnight', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-09T17:00:00Z'));
  expect(todayDate()).toBe('2026-12-10');
  expect(todayText()).toBe('Thứ Năm, ngày 10 tháng 12 năm 2026');
});

it('adds and compares calendar days across leap day and year boundaries', () => {
  expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
  expect(addDays('2026-12-27', 7)).toBe('2027-01-03');
  expect(diffDays('2027-01-03', '2026-12-27')).toBe(7);
});

describe('task due date labels', () => {
  it.each([
    ['2026-12-08', false, 'Quá hạn 2 ngày', 'overdue'],
    ['2026-12-08', true, '08/12', 'normal'],
    ['2026-12-10', false, 'Hôm nay', 'today'],
    ['2026-12-11', false, 'Ngày mai', 'normal'],
    ['2026-12-16', false, 'Thứ Tư', 'normal'],
    ['2026-12-17', false, '17/12', 'normal'],
  ] as const)('formats %s (done = %s)', (date, done, text, tone) => {
    expect(dueInfo(date, done, '2026-12-10')).toEqual({ text, tone });
  });
});

it('formats recent comment times in Vietnamese', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-10T08:00:00Z'));
  expect(relativeTime('2026-12-10T07:59:30Z')).toBe('Vừa xong');
  expect(relativeTime('2026-12-10T07:57:00Z')).toBe('3 phút trước');
  expect(relativeTime('2026-12-10T03:55:00Z')).toBe('4 giờ trước');
});
