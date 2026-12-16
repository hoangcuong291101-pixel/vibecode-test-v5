// LAYER 1 · routes: leave requests (/api/leave). Everyone signed in reads and asks; only the admin reviews.
import { Hono } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { requireAdmin } from "../staff-auth/index";
import { validateJson } from '../../core/middleware/validate';
import { leaveReviewSchema } from "./leave.schema";
import { cancelHandler, listHandler, requestHandler, reviewHandler } from './leave.controller';

export const leaveRoutes = new Hono<AppEnv>()
  .get('/leave', listHandler)
  .post('/leave', requestHandler)
  .post('/leave/:id/cancel', cancelHandler)
  .post('/leave/:id/review', requireAdmin, validateJson(leaveReviewSchema), reviewHandler);
