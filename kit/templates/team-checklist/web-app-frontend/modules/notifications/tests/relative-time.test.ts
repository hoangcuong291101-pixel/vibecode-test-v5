import { expect, it } from 'vitest';
import { formatRelativeTime } from '../relative-time';

const now = Date.parse('2026-12-10T12:00:00Z');
const ago = (seconds: number) => new Date(now - seconds * 1000).toISOString();

it.each([
  [0, 'vừa xong'],
  [59, 'vừa xong'],
  [60, '1 phút trước'],
  [59 * 60 + 59, '59 phút trước'],
  [60 * 60, '1 giờ trước'],
  [23 * 3600 + 3599, '23 giờ trước'],
  [24 * 3600, '1 ngày trước'],
  [7 * 86400 - 1, '6 ngày trước'],
])('%i seconds ago → %s', (seconds, text) => {
  expect(formatRelativeTime(ago(seconds), now)).toBe(text);
});

it('U1 shows dd/mm/yyyy from 7 days on', () => {
  expect(formatRelativeTime('2026-12-03T12:00:00Z', now)).toBe('03/12/2026');
  expect(formatRelativeTime('2025-01-05T12:00:00Z', now)).toBe('05/01/2025');
});

it('treats a time in the future as just now', () => {
  expect(formatRelativeTime(new Date(now + 3600_000).toISOString(), now)).toBe('vừa xong');
});

it('returns empty text for an invalid time', () => {
  expect(formatRelativeTime('không phải ngày', now)).toBe('');
});
