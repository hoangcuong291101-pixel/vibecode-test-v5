import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import type { UpdateShopSettingsInput } from './shop-settings.schema';
import { getAccess } from '../team-workspace/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import * as svc from './shop-settings.service';

export async function getShopSettingsHandler(c: Context<AppEnv>) {
  const { workspaceId } = getAccess(c);
  return c.json(await svc.getShopSettings(c.env.DB, workspaceId));
}

export async function updateShopSettingsHandler(c: JsonCtx<UpdateShopSettingsInput>) {
  const { workspaceId, role } = getAccess(c);
  return c.json(await svc.updateShopSettings(c.env.DB, workspaceId, role, c.req.valid('json')));
}
