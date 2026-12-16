import type { Context, MiddlewareHandler } from 'hono';
import type { AppEnv } from '../../core/types';
import { BusinessError } from '../../core/errors';
import { resolveSession } from './auth.service';
import { clearSessionCookie, readSessionToken } from '../../core/lib/session-cookie';

// Routes reachable without a session (the health check is what the deploy flow calls).
// Everything else under /api needs one (including /api/auth/me).
const PUBLIC_PATHS = new Set(['/api/health', '/api/auth/sign-up', '/api/auth/sign-in', '/api/auth/sign-out', '/api/auth/invitation-preview']);

// Runs on every /api request: finds the signed-in user from the session cookie, then blocks
// protected paths with 401 when there is none.
export const sessionMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const token = readSessionToken(c);
  if (token) {
    const userId = await resolveSession(c.env.DB, token);
    if (userId === null) clearSessionCookie(c);
    else c.set('userId', userId);
  }
  if (!PUBLIC_PATHS.has(c.req.path) && c.get('userId') === undefined) {
    throw new BusinessError(401, 'Bạn cần đăng nhập.');
  }
  await next();
};

// Owner contract: data features call this to know whose rows to read and write.
// sessionMiddleware has already set userId.
export function getCurrentUserId(c: Context<AppEnv>): number | null {
  return c.get('userId') ?? null;
}
