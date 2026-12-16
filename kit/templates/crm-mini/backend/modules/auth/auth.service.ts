// LAYER 3 · services: business logic and rules. Knows nothing about HTTP; calls repositories.
import { BusinessError } from '../../core/errors';
import {
  avatarUrl,
  findUserByUsername,
  findUserById,
  insertUser,
  resetFailedAttempts,
  saveFailedAttempts,
  setDisabled,
  updatePassword,
} from './users.repo';
import {
  deleteAllSessions,
  deleteSessionById,
  deleteSessionByTokenHash,
  findSessionByTokenHash,
  insertSession,
  renewSession,
} from './sessions.repo';
import type { UserRecord } from './users.repo';
import { hashPassword, verifyDummyPassword, verifyPassword } from '../../core/lib/password';
import { SESSION_LIFETIME_DAYS, generateToken, hashToken } from '../../core/lib/session-token';
import { getSignupInviteClaimer, getSignupInviteResolver } from '../../core/hooks';
import type { SignInInput, SignUpInput } from './auth.schema';

export type PublicUser = { id: number; username: string; displayName: string; avatarUrl: string | null };

export const toPublicUser = (user: UserRecord): PublicUser => ({
  id: user.id,
  username: user.username,
  displayName: user.displayName,
  avatarUrl: avatarUrl(user.id, user.avatarFileId),
});
export type SignedIn = { user: PublicUser; token: string };

const MAX_FAILED_ATTEMPTS = 5;
const LOCK_MINUTES = 15;
const RENEW_AFTER_MS = 24 * 60 * 60 * 1000;

const SIGN_IN_FAILED = 'Tên đăng nhập hoặc mật khẩu không đúng';
export const USERNAME_TAKEN = 'Tên đăng nhập đã có người dùng';
export const ACCOUNT_DISABLED = 'Tài khoản đã bị khoá. Hãy liên hệ người quản lý.';

const addMs = (from: Date, ms: number) => new Date(from.getTime() + ms).toISOString();
const sessionExpiry = (now: Date) => addMs(now, SESSION_LIFETIME_DAYS * 24 * 60 * 60 * 1000);

// Input shape rules live in common/schemas/auth.ts (checked by validateJson before the controller); values here are clean.

// Creates a fresh session and returns the raw token (only the cookie ever holds it).
async function startSession(db: D1Database, userId: number, oldToken: string | null): Promise<string> {
  // A new token on every sign-in; the session sent with the request is dropped (no session fixation).
  if (oldToken) await deleteSessionByTokenHash(db, await hashToken(oldToken));
  const token = generateToken();
  const now = new Date();
  await insertSession(db, {
    userId,
    tokenHash: await hashToken(token),
    expiresAt: sessionExpiry(now),
    now: now.toISOString(),
  });
  return token;
}

export async function signUp(db: D1Database, input: SignUpInput, oldToken: string | null): Promise<SignedIn> {
  const { username, displayName, password, inviteToken } = input;
  const resolve = inviteToken ? getSignupInviteResolver() : null;
  if (inviteToken && !resolve) throw new BusinessError(404, 'Liên kết mời không còn hiệu lực.');
  const invite = inviteToken && resolve ? await resolve(db, inviteToken) : null;
  if (invite && invite.username !== username) throw new BusinessError(400, 'Tên đăng nhập không khớp với lời mời.');
  const taken = new BusinessError(409, USERNAME_TAKEN);
  if (await findUserByUsername(db, username)) throw taken;
  const stored = await hashPassword(password);
  const user = { username, displayName, passwordHash: stored.hash, passwordSalt: stored.salt, passwordIterations: stored.iterations };
  const now = new Date().toISOString();
  const claim = invite ? getSignupInviteClaimer() : null;
  if (invite && !claim) throw new BusinessError(404, 'Liên kết mời không còn hiệu lực.');
  const id = invite && claim ? await claim(db, invite, user, now) : await insertUser(db, user, now);
  if (id === null) throw invite ? new BusinessError(404, 'Liên kết mời không còn hiệu lực.') : taken;
  return { user: { id, username, displayName, avatarUrl: null }, token: await startSession(db, id, oldToken) };
}

export async function signIn(db: D1Database, input: SignInInput, oldToken: string | null): Promise<SignedIn> {
  const { username, password } = input;
  const user = await findUserByUsername(db, username);
  if (!user) {
    await verifyDummyPassword(password);
    throw new BusinessError(401, SIGN_IN_FAILED);
  }

  const now = new Date();
  const passwordMatches = await verifyPassword(password, {
    hash: user.passwordHash,
    salt: user.passwordSalt,
    iterations: user.passwordIterations,
  });
  // Locked accounts fail with the same message, even with the right password.
  if (user.lockedUntil !== null && user.lockedUntil > now.toISOString()) {
    throw new BusinessError(401, SIGN_IN_FAILED);
  }
  if (!passwordMatches) {
    // An expired lock restarts the counter, so one wrong password after the lock does not lock again.
    const lockExpired = user.lockedUntil !== null;
    const failedAttempts = (lockExpired ? 0 : user.failedAttempts) + 1;
    const lockedUntil = failedAttempts >= MAX_FAILED_ATTEMPTS ? addMs(now, LOCK_MINUTES * 60 * 1000) : null;
    await saveFailedAttempts(db, user.id, failedAttempts, lockedUntil);
    throw new BusinessError(401, SIGN_IN_FAILED);
  }

  if (user.disabledAt !== null) throw new BusinessError(401, ACCOUNT_DISABLED);
  await resetFailedAttempts(db, user.id);
  return { user: toPublicUser(user), token: await startSession(db, user.id, oldToken) };
}

export async function signOut(db: D1Database, token: string | null): Promise<void> {
  if (token) await deleteSessionByTokenHash(db, await hashToken(token));
}

// Returns the signed-in user id, or null for an unknown or expired token (expired rows are deleted).
export async function resolveSession(db: D1Database, token: string): Promise<number | null> {
  const session = await findSessionByTokenHash(db, await hashToken(token));
  if (!session) return null;
  const now = new Date();
  if (session.expiresAt <= now.toISOString()) {
    await deleteSessionById(db, session.id);
    return null;
  }
  // Extend at most once per day so a busy session does not write on every request.
  if (now.getTime() - new Date(session.renewedAt).getTime() > RENEW_AFTER_MS) {
    await renewSession(db, session.id, sessionExpiry(now), now.toISOString());
  }
  return session.userId;
}

export async function getUser(db: D1Database, id: number): Promise<PublicUser> {
  const user = await findUserById(db, id);
  if (!user) throw new BusinessError(401, 'Bạn cần đăng nhập.');
  return toPublicUser(user);
}

// Creates an account without signing it in (used by managers who create accounts for other people).
export async function createAccount(
  db: D1Database,
  input: { username: string; displayName: string; password: string },
  now: string,
): Promise<number> {
  const stored = await hashPassword(input.password);
  const id = await insertUser(db, {
    username: input.username,
    displayName: input.displayName,
    passwordHash: stored.hash,
    passwordSalt: stored.salt,
    passwordIterations: stored.iterations,
  }, now);
  if (id === null) throw new BusinessError(409, USERNAME_TAKEN);
  return id;
}

// A new password also signs the account out of every device (and clears any temporary lock).
export async function setAccountPassword(db: D1Database, userId: number, password: string): Promise<void> {
  const stored = await hashPassword(password);
  await updatePassword(db, userId, { passwordHash: stored.hash, passwordSalt: stored.salt, passwordIterations: stored.iterations });
  await deleteAllSessions(db, userId);
}

export async function setAccountDisabled(db: D1Database, userId: number, disabled: boolean): Promise<void> {
  await setDisabled(db, userId, disabled ? new Date().toISOString() : null);
  if (disabled) await deleteAllSessions(db, userId);
}
