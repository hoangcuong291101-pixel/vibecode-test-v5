import { describe, expect, it } from 'vitest';
import { formatInviteCode, normalizeInviteCode } from '../shop-invites.schema';

describe('shop invite code format', () => {
  it('R2: normalizes invite codes and rejects invalid ones', () => {
    expect(normalizeInviteCode('abcd-2345')).toBe('ABCD2345');
    expect(normalizeInviteCode(' abcd 2345 ')).toBe('ABCD2345');
    expect(normalizeInviteCode('ABCD1234')).toBeNull();
    expect(normalizeInviteCode('ABCD')).toBeNull();
    expect(normalizeInviteCode('ABCD23456')).toBeNull();
  });

  it('R2: shows the code as two groups of four', () => {
    expect(formatInviteCode('ABCD2345')).toBe('ABCD-2345');
    expect(formatInviteCode('')).toBe('');
  });
});
