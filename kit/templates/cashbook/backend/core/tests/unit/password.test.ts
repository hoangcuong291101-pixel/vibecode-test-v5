import { describe, expect, it } from 'vitest';
import {
  hashPassword,
  PASSWORD_ITERATIONS,
  verifyDummyPassword,
  verifyPassword,
} from '../../lib/password';

describe('password hashing and verification', () => {
  it('hashes password with PBKDF2 and random salt', async () => {
    const h1 = await hashPassword('Secret123!');
    const h2 = await hashPassword('Secret123!');

    expect(h1.iterations).toBe(PASSWORD_ITERATIONS);
    expect(h1.salt).toBeTruthy();
    expect(h1.hash).toBeTruthy();
    expect(h1.salt).not.toBe(h2.salt);
    expect(h1.hash).not.toBe(h2.hash);
  });

  it('verifies matching password and rejects wrong password or mismatched hash length', async () => {
    const stored = await hashPassword('MyPass@2026');

    expect(await verifyPassword('MyPass@2026', stored)).toBe(true);
    expect(await verifyPassword('WrongPass@2026', stored)).toBe(false);
    expect(await verifyPassword('MyPass@2026', { ...stored, hash: 'AQID' })).toBe(false);
  });

  it('runs verifyDummyPassword without error', async () => {
    await expect(verifyDummyPassword('AnyPassword123')).resolves.toBeUndefined();
  });
});
