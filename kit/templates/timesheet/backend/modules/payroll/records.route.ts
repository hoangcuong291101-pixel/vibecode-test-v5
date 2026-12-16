// LAYER 1 · routes: periods (/api/records), error reports (/api/reports), CSV (/api/exports, admin).
import { Hono } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { requireAdmin } from "../staff-auth/index";
import { validateJson } from '../../core/middleware/validate';
import { editItemSchema, manualItemSchema, reportSchema, resolveReportSchema } from "./records.schema";
import * as h from './records.controller';

export const recordRoutes = new Hono<AppEnv>()
  .get('/records', h.periodsHandler)
  .get('/records/:key/attendance', h.attendanceHandler)
  .get('/records/:key/attendance/:emp', h.daysHandler)
  .get('/records/:key/payroll', h.payrollHandler)
  .post('/records/:key/payroll/:emp/items', requireAdmin, validateJson(manualItemSchema), h.addItemHandler)
  .patch('/records/:key/payroll/:emp/items/:item', requireAdmin, validateJson(editItemSchema), h.editItemHandler)
  .delete('/records/:key/payroll/:emp/items/:item', requireAdmin, h.removeItemHandler)
  .post('/records/:key/reports', validateJson(reportSchema), h.addReportHandler);
export const reportRoutes = new Hono<AppEnv>()
  .post('/reports/:id/resolve', requireAdmin, validateJson(resolveReportSchema), h.resolveReportHandler);
export const exportRoutes = new Hono<AppEnv>()
  .get('/exports/attendance.csv', requireAdmin, h.attendanceCsvHandler)
  .get('/exports/payroll.csv', requireAdmin, h.payrollCsvHandler);
