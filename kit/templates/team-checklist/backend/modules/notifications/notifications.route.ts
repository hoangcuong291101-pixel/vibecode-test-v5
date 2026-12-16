import { Hono } from 'hono';
import type { AppEnv } from '../../core/types';
import * as personal from './notification.controller';
import { deferJsonValidation, validateEmptyBody } from '../../core/middleware/validate.middleware';
import { markNotificationReadSchema } from './notifications.schema';

export const notificationRoutes = new Hono<AppEnv>()
  .get('/', personal.listNotifications)
  .get('/unread-count', personal.unreadCount)
  .post('/read-all', validateEmptyBody, personal.markAllNotificationsRead)
  .patch('/:id', deferJsonValidation(markNotificationReadSchema), personal.markNotificationRead);
