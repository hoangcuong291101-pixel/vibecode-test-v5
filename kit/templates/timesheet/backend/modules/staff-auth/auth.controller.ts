// LAYER 2 · controllers: read the HTTP request, call a service, return JSON. No SQL, no rules.
import type { Context } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { BusinessError } from '../../core/errors';
import { getCurrentUserId } from './session.middleware';
import { clearSessionCookie, readSessionToken, setSessionCookie } from '../../core/lib/timesheet-session-cookie';
import { getUser, signIn, signOut } from './auth.service';
import type { SignInInput } from "./auth.schema";
import type { JsonCtx } from '../../core/middleware/validate';
import { loadSettings } from "../staff-accounts/index";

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
  const [user, settings] = await Promise.all([getUser(c.env.DB, userId), loadSettings(c.env.DB)]);
  const scheduleEnabled = user.role === 'admin' || (user.scheduleType !== null && settings.types[user.scheduleType]);
  return c.json({ user: { ...user, scheduleEnabled }, now: c.get('now') });
}
