// LAYER 1 · routes: settings (#/settings, admin only).
import { Hono } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { requireAdmin } from "../staff-auth/index";
import * as h from './settings.controller';

export const settingsRoutes = new Hono<AppEnv>()
  .use('/settings', requireAdmin)
  .use('/settings/*', requireAdmin)
  .get('/settings', h.readHandler)
  .patch('/settings/types', h.typesHandler)
  .patch('/settings/type-default/:type', h.typeDefaultHandler)
  .patch('/settings/fixed', h.fixedHandler)
  .delete('/settings/day-hours/:date', h.removeDayHoursHandler)
  .post('/settings/templates', h.addTemplateHandler)
  .patch('/settings/templates/:id', h.editTemplateHandler)
  .post('/settings/holidays', h.addHolidayHandler)
  .patch('/settings/holidays/:id', h.editHolidayHandler)
  .delete('/settings/holidays/:id', h.removeHolidayHandler)
  .post('/settings/rules', h.addRuleHandler)
  .patch('/settings/rules/:id', h.editRuleHandler)
  .delete('/settings/rules/:id', h.stopRuleHandler)
  .put('/settings/standing/:id', h.standingHandler)
  .patch('/settings/own-shift/:id', h.ownShiftHandler)
  .patch('/settings/:group', h.groupHandler);
