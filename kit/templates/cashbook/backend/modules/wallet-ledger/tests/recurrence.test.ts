import { describe, expect, it } from 'vitest';
import { nextAfter, nextOnOrAfter, occurrencesBetween } from '../recurrence';

describe('recurrence pure date math', () => {
  it('clamps monthly day 31 to end of short months and returns to 31', () => {
    const dates = occurrencesBetween(
      { frequency: 'monthly', startDate: '2026-01-31', endDate: null },
      '2026-01-31',
      '2026-05-31',
    );
    expect(dates).toEqual(['2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31']);

    // Leap year 2024
    const leap = occurrencesBetween(
      { frequency: 'monthly', startDate: '2024-01-31', endDate: null },
      '2024-01-31',
      '2024-03-31',
    );
    expect(leap).toEqual(['2024-01-31', '2024-02-29', '2024-03-31']);
  });

  it('computes weekly and daily occurrences and nextOnOrAfter', () => {
    expect(
      occurrencesBetween({ frequency: 'weekly', startDate: '2026-12-01', endDate: '2026-12-20' }, '2026-12-01', '2026-12-31'),
    ).toEqual(['2026-12-01', '2026-12-08', '2026-12-15']);

    expect(nextOnOrAfter({ frequency: 'monthly', startDate: '2026-01-31' }, '2026-02-15')).toBe('2026-02-28');
    expect(nextAfter({ frequency: 'daily', startDate: '2026-12-01' }, '2026-12-05')).toBe('2026-12-06');
  });
});
