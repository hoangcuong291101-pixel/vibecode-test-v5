// Small helpers shared by controllers: who is calling, and the :id of the route.
import type { Context } from 'hono';
import type { AppEnv } from '../types';
import { BusinessError } from '../errors';

export type Ctx = Context<AppEnv>;

// The session middleware already rejects requests without a session; this only narrows the type.
export function currentUser(c: Ctx): number {
  const userId = c.get('userId') ?? null;
  if (userId === null) throw new BusinessError(401, 'Bạn cần đăng nhập.');
  return userId;
}

// Routes with :id always have it; the fallback only satisfies the types and is rejected as not found.
export const idParam = (c: Ctx, name = 'id'): string => c.req.param(name) ?? '';
