import type { Context, MiddlewareHandler } from 'hono';
import type { AppEnv, SessionUser } from "../../core/timesheet-types";
import { BusinessError } from '../../core/errors';
import { getUser, resolveSession } from './auth.service';
import { clearSessionCookie, readSessionToken } from '../../core/lib/timesheet-session-cookie';
import { nowFor } from '../../core/lib/clock';

// Routes reachable without a session (the health check is what the deploy flow calls).
// Everything else under /api needs one (including /api/auth/me).
const PUBLIC_PATHS = new Set(['/api/health', '/api/auth/sign-in', '/api/auth/sign-out', '/api/test/reset']);
export const NO_ACCESS = 'Bạn không có quyền xem trang này.';

// Runs on every /api request: sets the shop time, finds the signed-in user from the session cookie,
// then blocks protected paths with 401 when there is none.
export const sessionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  c.set('now', nowFor(c.env, c.req.header('x-test-now')));
  const token = readSessionToken(c);
  if (token) {
    const userId = await resolveSession(c.env.DB, token);
    if (userId === null) clearSessionCookie(c);
    else {
      const user = await getUser(c.env.DB, userId).catch(() => null);
      if (user) {
        c.set('userId', userId);
        c.set('user', { id: user.id, role: user.role, employeeId: user.employeeId });
      } else clearSessionCookie(c);
    }
  }
  if (!PUBLIC_PATHS.has(c.req.path) && c.get('userId') === undefined) {
    throw new BusinessError(401, 'Bạn cần đăng nhập.');
  }
  await next();
};

// Owner contract: data features call this to know whose rows to read and write.
export function getCurrentUserId(c: Context<AppEnv>): number | null {
  return c.get('userId') ?? null;
}
export function currentUser(c: Context<AppEnv>): SessionUser {
  const user = c.get('user');
  if (!user) throw new BusinessError(401, 'Bạn cần đăng nhập.');
  return user;
}
// Admin-only routes (O9: direct calls are checked too).
export const requireAdmin: MiddlewareHandler<AppEnv> = async (c, next) => {
  if (currentUser(c).role !== 'admin') throw new BusinessError(403, NO_ACCESS);
  await next();
};
export const today = (c: Context<AppEnv>): string => c.get('now').slice(0, 10);
