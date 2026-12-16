// LAYER 1 · routes: salary advances (/api/advances). Employees ask and cancel; only the admin approves or rejects.
import { Hono } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { requireAdmin } from "../staff-auth/index";
import { validateJson } from '../../core/middleware/validate';
import { advanceRejectSchema, advanceRequestSchema } from "./advances.schema";
import { approveHandler, cancelHandler, listHandler, rejectHandler, requestHandler } from './advances.controller';

export const advanceRoutes = new Hono<AppEnv>()
  .get('/advances', listHandler)
  .post('/advances', validateJson(advanceRequestSchema), requestHandler)
  .post('/advances/:id/cancel', cancelHandler)
  .post('/advances/:id/approve', requireAdmin, approveHandler)
  .post('/advances/:id/reject', requireAdmin, validateJson(advanceRejectSchema), rejectHandler);
