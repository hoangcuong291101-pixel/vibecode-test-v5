import type { MiddlewareHandler } from 'hono';
import type { AppEnv } from '../../core/types';
import { getCurrentUserId } from '../auth/index';
import { ensureStarterData } from './setup.service';
import { generateDue } from './recurring.service';

export const setupMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const userId = getCurrentUserId(c);
  if (userId !== null) {
    await ensureStarterData(c.env.DB, userId);
    if (c.req.method === 'GET') {
      await generateDue(c.env.DB, userId);
    }
  }
  await next();
};
