// LAYER 3 · services: the signed-in person's own account (names, password, profile picture, kept as a file on R2).
import type { ObjectStorage } from '../../core/lib/storage';
import { BusinessError } from '../../core/errors';
import {
  deleteOtherSessions,
  findUserById,
  findUserByUsername,
  getUser,
  MAX_PASSWORD_LENGTH,
  setAvatarFile,
  updatePassword,
  updateProfile as updateUserProfile,
  USERNAME_TAKEN,
} from '../auth/index';
import type { PublicUser } from '../auth/index';
import { profileSchemaFor } from './account.schema';
import { parseInput } from '../../core/helpers/input';
import type { ChangePasswordInput, ProfileInput } from './account.schema';
import { hashPassword, verifyPassword } from '../../core/lib/password';
import { claimAvatar, removeOtherAvatars } from '../file-upload/index';
import type { SetAvatarInput } from '../file-upload/index';
import { hashToken } from '../../core/lib/session-token';
import { lengthOf } from '../../core/pure/utils/text';

async function loadUser(db: D1Database, userId: number) {
  const user = await findUserById(db, userId);
  if (!user) throw new BusinessError(401, 'Bạn cần đăng nhập.');
  return user;
}

export async function updateProfile(db: D1Database, userId: number, input: ProfileInput): Promise<{ user: PublicUser }> {
  const current = await loadUser(db, userId);
  const profile = parseInput(profileSchemaFor(current.username), input);
  const username = profile.username ?? current.username;
  const displayName = profile.displayName ?? current.displayName;
  if (username !== current.username) {
    const owner = await findUserByUsername(db, username);
    if (owner && owner.id !== userId) throw new BusinessError(409, USERNAME_TAKEN);
  }
  if (!(await updateUserProfile(db, userId, username, displayName))) throw new BusinessError(409, USERNAME_TAKEN);
  return { user: await getUser(db, userId) };
}

// Changes the password and signs out every other device; the session that made the request stays.
export async function changePassword(db: D1Database, userId: number, token: string | null, input: ChangePasswordInput): Promise<void> {
  const { currentPassword: current, newPassword: next } = input;
  const user = await loadUser(db, userId);
  const matches = lengthOf(current) <= MAX_PASSWORD_LENGTH && (await verifyPassword(current, { hash: user.passwordHash, salt: user.passwordSalt, iterations: user.passwordIterations }));
  if (!matches) throw new BusinessError(400, 'Mật khẩu hiện tại không đúng.');
  const stored = await hashPassword(next);
  await updatePassword(db, userId, { passwordHash: stored.hash, passwordSalt: stored.salt, passwordIterations: stored.iterations });
  if (token) await deleteOtherSessions(db, userId, await hashToken(token));
}

// Takes an uploaded avatar file (POST /api/uploads purpose=avatar) as the picture; the old picture goes from D1 and R2.
export async function setAvatar(db: D1Database, bucket: ObjectStorage, userId: number, { fileId }: SetAvatarInput): Promise<{ user: PublicUser }> {
  await claimAvatar(db, userId, fileId);
  await loadUser(db, userId);
  await setAvatarFile(db, userId, fileId);
  await removeOtherAvatars(db, bucket, userId, fileId);
  return { user: await getUser(db, userId) };
}

export async function removeAvatar(db: D1Database, bucket: ObjectStorage, userId: number): Promise<{ user: PublicUser }> {
  await setAvatarFile(db, userId, null);
  await removeOtherAvatars(db, bucket, userId, null);
  return { user: await getUser(db, userId) };
}
