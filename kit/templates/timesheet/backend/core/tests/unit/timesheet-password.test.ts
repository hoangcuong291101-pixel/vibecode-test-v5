import { describe, expect, it } from 'vitest';
import { hashPassword, PASSWORD_ITERATIONS, verifyDummyPassword, verifyPassword } from '../../lib/password';

describe('password hashing', () => {
  it('hashes with PBKDF2 and verifies matching and non-matching passwords', async () => {
    const stored = await hashPassword('MatKhau@123');
    expect(stored.iterations).toBe(PASSWORD_ITERATIONS);
    expect(stored.salt).toBeTruthy();
    expect(stored.hash).toBeTruthy();
    expect(await verifyPassword('MatKhau@123', stored)).toBe(true);
    expect(await verifyPassword('MatKhau@124', stored)).toBe(false);
  });

  it('uses a fresh random salt on each hash', async () => {
    const a = await hashPassword('SamePass1!');
    const b = await hashPassword('SamePass1!');
    expect(a.salt).not.toBe(b.salt);
    expect(a.hash).not.toBe(b.hash);
  });

  it('rejects when hash length does not match', async () => {
    const stored = await hashPassword('Secret123!');
    expect(await verifyPassword('Secret123!', { ...stored, hash: 'AAAA' })).toBe(false);
  });

  it('runs verifyDummyPassword without throwing', async () => {
    await expect(verifyDummyPassword('any-password')).resolves.toBeUndefined();
  });
});
