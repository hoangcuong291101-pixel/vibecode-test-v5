// LAYER 1 · routes: today's clock board and clock in/out (/api/clock), typed times (/api/attendance, admin).
import { Hono } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { requireAdmin } from "../staff-auth/index";
import { validateJson } from '../../core/middleware/validate';
import { clockSchema, timeEntrySchema } from "./attendance.schema";
import { boardHandler, inHandler, outHandler, timesHandler } from './attendance.controller';

export const clockRoutes = new Hono<AppEnv>()
  .get('/clock', boardHandler)
  .post('/clock/in', validateJson(clockSchema), inHandler)
  .post('/clock/out', validateJson(clockSchema), outHandler);
export const attendanceRoutes = new Hono<AppEnv>()
  .put('/attendance/:id/:date', requireAdmin, validateJson(timeEntrySchema), timesHandler);
