import { describe, expect, it } from 'vitest';
import { generateToken, hashToken, SESSION_LIFETIME_DAYS, SESSION_LIFETIME_SECONDS } from '../../lib/session-token';

describe('session-token', () => {
  it('defines a 7-day session lifetime in seconds', () => {
    expect(SESSION_LIFETIME_DAYS).toBe(7);
    expect(SESSION_LIFETIME_SECONDS).toBe(604800);
  });

  it('generates unique 43-char base64url tokens without padding', () => {
    const a = generateToken();
    const b = generateToken();
    expect(a).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(b).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(a).not.toBe(b);
  });

  it('hashes tokens deterministically to 64-char lowercase hex SHA-256', async () => {
    const h1 = await hashToken('test-token');
    const h2 = await hashToken('test-token');
    const h3 = await hashToken('other-token');
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });
});
