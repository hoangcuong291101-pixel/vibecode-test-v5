import { describe, expect, it } from 'vitest';
import {
  generateToken,
  hashToken,
  SESSION_LIFETIME_DAYS,
  SESSION_LIFETIME_SECONDS,
} from '../../lib/session-token';

describe('session token helpers', () => {
  it('defines 7-day session lifetime constants', () => {
    expect(SESSION_LIFETIME_DAYS).toBe(7);
    expect(SESSION_LIFETIME_SECONDS).toBe(7 * 24 * 60 * 60);
  });

  it('generates 43-char base64url tokens without padding', () => {
    const t1 = generateToken();
    const t2 = generateToken();

    expect(t1).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(t2).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(t1).not.toBe(t2);
  });

  it('hashes tokens deterministically to 64-char hex SHA-256', async () => {
    const h1 = await hashToken('sample-token');
    const h2 = await hashToken('sample-token');
    const h3 = await hashToken('other-token');

    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});
