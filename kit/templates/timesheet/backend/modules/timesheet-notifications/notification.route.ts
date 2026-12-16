// LAYER 1 · routes: notifications (O7).
import { Hono } from 'hono';
import type { AppEnv } from "../../core/timesheet-types";
import { validateJson } from '../../core/middleware/validate';
import { readNotificationSchema } from "./notifications.schema";
import { listHandler, readAllHandler, readHandler } from './notification.controller';

export const notificationRoutes = new Hono<AppEnv>()
  .get('/notifications', listHandler)
  .post('/notifications/read-all', readAllHandler)
  .patch('/notifications/:id', validateJson(readNotificationSchema), readHandler);
