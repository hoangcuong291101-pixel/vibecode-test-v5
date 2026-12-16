import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { currentUser, idParam } from '../../core/helpers/request';
import { getAccess } from '../team-workspace/index';
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import type { EmptyInviteBody } from './shop-invites.schema';
import * as svc from './shop-invites.service';

export async function getOpenInviteHandler(c: Context<AppEnv>) {
  const { db, workspaceId, userId, role } = getAccess(c);
  return c.json(await svc.getOpenInvite(db, workspaceId, userId, role));
}

export async function renewOpenInviteHandler(c: DeferredJsonCtx<EmptyInviteBody>) {
  const { db, workspaceId, userId, role } = getAccess(c);
  c.req.valid('json')();
  return c.json(await svc.renewOpenInvite(db, workspaceId, userId, role));
}

export async function inspectInviteHandler(c: Context<AppEnv>) {
  return c.json(await svc.inspectInvite(c.env.DB, idParam(c, 'code'), currentUser(c)));
}

export async function joinInviteHandler(c: DeferredJsonCtx<EmptyInviteBody>) {
  c.req.valid('json')();
  return c.json(await svc.joinInvite(c.env.DB, idParam(c, 'code'), currentUser(c)));
}
