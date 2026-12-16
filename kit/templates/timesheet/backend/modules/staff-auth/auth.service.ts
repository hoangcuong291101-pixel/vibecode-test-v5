import { BusinessError } from '../../core/errors';
import { resolveSession, signIn as signInShared, signOut } from '../auth/index';
import { findStaffUser } from './staff.repo';
import type { StaffUser } from './staff.repo';
import type { SignInInput } from "./auth.schema";

export type PublicUser = StaffUser;
export type SignedIn = { user: PublicUser; token: string };
export { resolveSession, signOut };

const SIGN_IN_FAILED = 'Tên đăng nhập hoặc mật khẩu không đúng';

// The shared auth module checks the password and keeps the session; this adds the staff role.
export async function signIn(db: D1Database, input: SignInInput, oldToken: string | null): Promise<SignedIn> {
  // Huge inputs are refused without hashing them.
  if ([...input.password].length > 128) throw new BusinessError(401, SIGN_IN_FAILED);
  const result = await signInShared(db, input, oldToken);
  const user = await findStaffUser(db, result.user.id);
  if (!user) {
    // A valid user without a staff role gets no session.
    await signOut(db, result.token);
    throw new BusinessError(401, SIGN_IN_FAILED);
  }
  return { user, token: result.token };
}

export async function getUser(db: D1Database, id: number): Promise<PublicUser> {
  const user = await findStaffUser(db, id);
  if (!user) throw new BusinessError(401, 'Bạn cần đăng nhập.');
  return user;
}
