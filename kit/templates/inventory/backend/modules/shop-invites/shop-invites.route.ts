import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { deferJsonValidation } from '../../core/middleware/validate.middleware';
import { emptyInviteBodySchema } from './shop-invites.schema';
import * as ctrl from './shop-invites.controller';

// Không cần X-Workspace-Id: người được mời chưa ở trong cửa hàng.
export const shopInvitePersonalRoutes = new Hono<AppEnv>()
  .get('/invites/:code', ctrl.inspectInviteHandler)
  .post('/invites/:code/join', deferJsonValidation(emptyInviteBodySchema, true), ctrl.joinInviteHandler);

// Cần X-Workspace-Id (app.ts gắn workspaceMiddleware cho /workspace/*).
export const shopInviteScopedRoutes = new Hono<AppEnv>()
  .get('/workspace/invite', ctrl.getOpenInviteHandler)
  .post('/workspace/invite', deferJsonValidation(emptyInviteBodySchema, true), ctrl.renewOpenInviteHandler);
