import { describe, expect, it } from 'vitest';
import { resolvePeriod } from '../period';

describe('period helper', () => {
  it('R2: computes previous 7-day period and day bucket', () => {
    const p = resolvePeriod('2026-12-02', '2026-12-08');
    expect(p.days).toBe(7);
    expect(p.prevFrom).toBe('2026-11-25');
    expect(p.prevTo).toBe('2026-12-01');
    expect(p.bucket).toBe('day');
    expect(p.previousLabel).toBe('so với 7 ngày trước');
  });

  it('R2: uses month bucket when range exceeds 62 days', () => {
    const p = resolvePeriod('2026-09-01', '2026-12-08');
    expect(p.bucket).toBe('month');
  });
});
