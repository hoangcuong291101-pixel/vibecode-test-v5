// LAYER 1 · routes: only declare "which path goes to which controller".
import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import { validateJson, validateEmptyBody } from '../../core/middleware/validate.middleware';
import { invitePreviewSchema, signInSchema, signUpSchema } from './auth.schema';
import { invitationPreview, meHandler, signInHandler, signOutHandler, signUpHandler } from './auth.controller';

export const authRoutes = new Hono<AppEnv>()
  .post('/sign-up', validateJson(signUpSchema), signUpHandler)
  .post('/invitation-preview', validateJson(invitePreviewSchema), invitationPreview)
  .post('/sign-in', validateJson(signInSchema), signInHandler)
  .post('/sign-out', validateEmptyBody, signOutHandler)
  .get('/me', meHandler);
