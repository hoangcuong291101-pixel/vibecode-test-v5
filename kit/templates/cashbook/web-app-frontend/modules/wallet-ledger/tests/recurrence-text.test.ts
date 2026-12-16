import { describe, expect, it } from 'vitest';
import { recurrenceHint, recurrenceLabel } from '../recurrence-text';

describe('recurrence-text utils', () => {
  it('builds readable Vietnamese labels for daily, weekly, and monthly', () => {
    expect(recurrenceLabel('daily', '2026-12-01')).toBe('Hằng ngày');
    expect(recurrenceLabel('weekly', '2026-12-08')).toBe('Hằng tuần, Thứ Ba');
    expect(recurrenceLabel('monthly', '2026-12-05')).toBe('Hằng tháng, ngày 5');
  });

  it('builds readable Vietnamese hints for daily, weekly, and monthly', () => {
    expect(recurrenceHint('daily', '2026-12-01')).toBe('Ghi tự động mỗi ngày, bắt đầu 01/12/2026.');
    expect(recurrenceHint('weekly', '2026-12-08')).toBe('Ghi tự động mỗi Thứ Ba, bắt đầu 08/12/2026.');
    expect(recurrenceHint('monthly', '2026-12-01')).toBe('Ghi tự động ngày 1 hằng tháng, bắt đầu 01/12/2026.');
  });
});
