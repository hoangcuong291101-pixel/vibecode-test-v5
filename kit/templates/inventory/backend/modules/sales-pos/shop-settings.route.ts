import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson } from '../../core/middleware/validate.middleware';
import { updateShopSettingsSchema } from './shop-settings.schema';
import * as ctrl from './shop-settings.controller';

export const shopSettingsRoutes = new Hono<AppEnv>()
  .get('/shop-settings', ctrl.getShopSettingsHandler)
  .patch('/shop-settings', validateJson(updateShopSettingsSchema), ctrl.updateShopSettingsHandler);
