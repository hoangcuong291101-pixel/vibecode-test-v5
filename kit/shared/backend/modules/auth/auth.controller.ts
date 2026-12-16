// LAYER 2 · controllers: read the HTTP request, call a service, return JSON. No SQL, no rules.
import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { BusinessError } from '../../core/errors';
import { getCurrentUserId } from './session.middleware';
import { clearSessionCookie, readSessionToken, setSessionCookie } from '../../core/lib/session-cookie';
import { getUser, signIn, signOut, signUp } from './auth.service';
import type { SignInInput, SignUpInput } from './auth.schema';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import { getSignupInviteResolver } from '../../core/hooks';

export async function invitationPreview(c: JsonCtx<{ token: string }>) {
  const resolve = getSignupInviteResolver();
  if (!resolve) throw new BusinessError(404, 'Liên kết mời không còn hiệu lực.');
  const invite = await resolve(c.env.DB, c.req.valid('json').token);
  c.header('Cache-Control', 'no-store');
  return c.json({ username: invite.username, workspaceName: invite.workspaceName });
}

export async function signUpHandler(c: JsonCtx<SignUpInput>) {
  const result = await signUp(c.env.DB, c.req.valid('json'), readSessionToken(c));
  setSessionCookie(c, result.token);
  return c.json({ user: result.user }, 201);
}

export async function signInHandler(c: JsonCtx<SignInInput>) {
  const result = await signIn(c.env.DB, c.req.valid('json'), readSessionToken(c));
  setSessionCookie(c, result.token);
  return c.json({ user: result.user });
}

export async function signOutHandler(c: Context<AppEnv>) {
  await signOut(c.env.DB, readSessionToken(c));
  clearSessionCookie(c);
  return c.json({ ok: true });
}

export async function meHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c);
  if (userId === null) throw new BusinessError(401, 'Bạn cần đăng nhập.');
  return c.json({ user: await getUser(c.env.DB, userId) });
}
