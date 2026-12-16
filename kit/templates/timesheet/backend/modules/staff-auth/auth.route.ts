// LAYER 1 · routes: only declare "which path goes to which controller".
import { Hono } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { validateJson } from '../../core/middleware/validate';
import { signInSchema } from "./auth.schema";
import { meHandler, signInHandler, signOutHandler } from './auth.controller';

export const authRoutes = new Hono<AppEnv>()
  .post('/auth/sign-in', validateJson(signInSchema), signInHandler)
  .post('/auth/sign-out', signOutHandler)
  .get('/auth/me', meHandler);
