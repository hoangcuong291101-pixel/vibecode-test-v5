import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import * as account from './account.controller';
import { validateJson, validateRequestJson, validateEmptyBody } from '../../core/middleware/validate.middleware';
import { changePasswordSchema, profileSchema } from './account.schema';
import { setAvatarSchema } from '../file-upload/index';

export const accountRoutes = new Hono<AppEnv>()
  .patch('/', validateJson(profileSchema), account.updateProfile)
  .post('/password', validateJson(changePasswordSchema), account.changePassword)
  .put('/avatar', validateRequestJson(setAvatarSchema), account.setAvatar)
  .delete('/avatar', validateEmptyBody, account.removeAvatar);
