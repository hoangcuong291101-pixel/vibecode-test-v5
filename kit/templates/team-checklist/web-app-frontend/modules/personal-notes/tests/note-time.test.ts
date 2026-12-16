import { describe, expect, it } from 'vitest';
import { formatNoteTime } from '../note-time';

describe('formatNoteTime', () => {
  it('returns empty string for invalid ISO dates', () => {
    expect(formatNoteTime('')).toBe('');
    expect(formatNoteTime('not-a-date')).toBe('');
  });

  it('formats valid ISO strings in vi-VN date/time format', () => {
    const formatted = formatNoteTime('2026-12-09T14:30:00.000Z');
    expect(formatted).toMatch(/\d{2}\/\d{2}\/2026/);
    expect(formatted).toMatch(/\d{2}:\d{2}/);
  });
});
