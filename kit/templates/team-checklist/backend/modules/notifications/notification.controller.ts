// LAYER 2 · controllers: notifications of the signed-in user.
import * as notificationsService from './notification.service';
import { currentUser, idParam } from '../../core/helpers/request';
import type { Ctx } from '../../core/helpers/request';
import type { DeferredJsonCtx } from '../../core/middleware/validate.middleware';
import type { MarkNotificationReadInput } from './notifications.schema';

export async function listNotifications(c: Ctx) {
  return c.json(await notificationsService.listNotifications(c.env.DB, currentUser(c), c.req.query('page')));
}

export async function unreadCount(c: Ctx) {
  return c.json(await notificationsService.unreadCount(c.env.DB, currentUser(c)));
}

export async function markNotificationRead(c: DeferredJsonCtx<MarkNotificationReadInput>) {
  return c.json(await notificationsService.markNotificationRead(c.env.DB, currentUser(c), idParam(c), c.req.valid('json')));
}

export async function markAllNotificationsRead(c: Ctx) {
  await notificationsService.markAllNotificationsRead(c.env.DB, currentUser(c));
  return c.json({ ok: true });
}
