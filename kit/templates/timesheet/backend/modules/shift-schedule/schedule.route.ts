// LAYER 1 · routes: schedule (#/schedule). Own day hours are admin only; roster changes check the caller's right.
import { Hono } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { requireAdmin } from "../staff-auth/index";
import { validateJson } from '../../core/middleware/validate';
import { dayHoursSchema, rosterChangeSchema } from "./schedule.schema";
import { dayHoursHandler, readHandler, resetDayHoursHandler, rosterHandler } from './schedule.controller';

export const scheduleRoutes = new Hono<AppEnv>()
  .get('/schedule', readHandler)
  .put('/schedule/day-hours/:date', requireAdmin, validateJson(dayHoursSchema), dayHoursHandler)
  .delete('/schedule/day-hours/:date', requireAdmin, resetDayHoursHandler)
  .post('/schedule/roster/:date/add', validateJson(rosterChangeSchema), rosterHandler('add'))
  .post('/schedule/roster/:date/remove', validateJson(rosterChangeSchema), rosterHandler('remove'));
