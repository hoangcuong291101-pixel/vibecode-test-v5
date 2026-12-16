import { parseOptionalId } from '../../core/pure/common';
import { createR2Storage } from '../../core/lib/r2-storage';
import type { ObjectStorage } from '../../core/lib/storage';
import type { Context, MiddlewareHandler } from 'hono';
import type { AppEnv } from '../../core/types';
import { BusinessError } from '../../core/errors';
import { findMembership } from './workspace.repo';
import type { Role } from '../../core/helpers/workspace-roles';

const NO_WORKSPACE = 'Bạn không còn ở trong nhóm này.';

// Routes scoped to one workspace: reads X-Workspace-Id and checks the caller is a member. The id and the role are
// never taken from the body (team-workspace §2).
export const workspaceMiddleware: MiddlewareHandler<AppEnv> = async (c, next) => {
  const workspaceId = parseOptionalId(c.req.header('X-Workspace-Id'));
  const userId = c.get('userId');
  if (workspaceId === undefined || userId === undefined) throw new BusinessError(403, NO_WORKSPACE, 'no-workspace');
  const role = await findMembership(c.env.DB, workspaceId, userId);
  if (role === null) throw new BusinessError(403, NO_WORKSPACE, 'no-workspace');
  c.set('workspaceId', workspaceId);
  c.set('workspaceRole', role);
  await next();
};

export type Access = { db: D1Database; files: ObjectStorage; userId: number; workspaceId: number; role: Role };

// What every scoped service needs; the middleware has already set these values.
export function getAccess(c: Context<AppEnv>): Access {
  const userId = c.get('userId');
  const workspaceId = c.get('workspaceId');
  const role = c.get('workspaceRole');
  if (userId === undefined || workspaceId === undefined || role === undefined) {
    throw new BusinessError(403, NO_WORKSPACE, 'no-workspace');
  }
  return { db: c.env.DB, files: createR2Storage(c.env.FILES), userId, workspaceId, role };
}
