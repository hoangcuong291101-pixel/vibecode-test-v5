import { describe, expect, it } from 'vitest';
import { nowFor, realNow } from '../../lib/clock';
import type { Bindings } from '../../timesheet-types';

const env = (over: Partial<Bindings> = {}): Bindings => ({
  DB: {} as D1Database,
  ASSETS: {} as Fetcher,
  FILES: {} as R2Bucket,
  ...over,
});

describe('clock', () => {
  it('formats realNow in Asia/Ho_Chi_Minh (+07:00) across UTC day/month/year boundaries', () => {
    expect(realNow(new Date('2026-12-31T17:05:00Z'))).toBe('2027-01-01T00:05');
    expect(realNow(new Date('2026-12-09T01:30:00Z'))).toBe('2026-12-09T08:30');
  });

  it('uses override header only when TEST_MODE=1 and override is a valid stamp', () => {
    expect(nowFor(env({ TEST_MODE: '1', APP_NOW: '2026-12-09T08:00' }), '2026-12-10T09:15')).toBe('2026-12-10T09:15');
    expect(nowFor(env({ TEST_MODE: '1', APP_NOW: '2026-12-09T08:00' }), 'invalid-stamp')).toBe('2026-12-09T08:00');
    expect(nowFor(env({ TEST_MODE: '0', APP_NOW: '2026-12-09T08:00' }), '2026-12-10T09:15')).toBe('2026-12-09T08:00');
  });

  it('handles APP_NOW as full timestamp, date-only, or invalid', () => {
    expect(nowFor(env({ APP_NOW: ' 2026-11-15T14:30 ' }))).toBe('2026-11-15T14:30');

    const dateOnly = nowFor(env({ APP_NOW: '2026-11-15' }));
    expect(dateOnly).toMatch(/^2026-11-15T\d{2}:\d{2}$/);
    expect(dateOnly.slice(11)).toBe(realNow().slice(11));

    const invalid = nowFor(env({ APP_NOW: 'not-a-date' }));
    expect(invalid).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });
});
