// LAYER 3 · services: in-app notifications, and the function other services/submodules call to record an event.
import { BusinessError } from '../../core/errors';
import * as notificationsRepository from './notification.repo';
import type { Notification, NewNotification } from './notification.repo';
import { runNotificationEnrichers } from '../../core/hooks';
import { PAGE_SIZE, parseId, parsePage } from '../../core/helpers/validation';
import type { MarkNotificationReadInput } from './notifications.schema';
import type { Page } from '../../core/helpers/validation';

const NOT_FOUND = 'Không tìm thấy thông báo này.';

export type NotificationPage = Page<Notification> & { unread: number };

export async function listNotifications(db: D1Database, userId: number, rawPage: string | undefined): Promise<NotificationPage> {
  const page = parsePage(rawPage);
  const [rawItems, total, unread] = await Promise.all([
    notificationsRepository.listNotifications(db, userId, PAGE_SIZE, (page - 1) * PAGE_SIZE),
    notificationsRepository.countNotifications(db, userId),
    notificationsRepository.countUnread(db, userId),
  ]);
  const items = await runNotificationEnrichers(db, userId, rawItems);
  return { items, total, page, pageSize: PAGE_SIZE, unread };
}

export async function unreadCount(db: D1Database, userId: number): Promise<{ unread: number }> {
  return { unread: await notificationsRepository.countUnread(db, userId) };
}

export async function markNotificationRead(db: D1Database, userId: number, rawId: string, parse: () => MarkNotificationReadInput): Promise<Notification> {
  const id = parseId(rawId, NOT_FOUND);
  parse();
  if (!(await notificationsRepository.findNotification(db, userId, id))) throw new BusinessError(404, NOT_FOUND);
  await notificationsRepository.markRead(db, userId, id, new Date().toISOString());
  const updated = await notificationsRepository.findNotification(db, userId, id);
  if (!updated) throw new BusinessError(404, NOT_FOUND);
  const [enriched] = await runNotificationEnrichers(db, userId, [updated]);
  return enriched ?? updated;
}

export async function markAllNotificationsRead(db: D1Database, userId: number): Promise<void> {
  await notificationsRepository.markAllRead(db, userId, new Date().toISOString());
}

// Event writers: never notify the person who did the action.
export async function recordNotifications(db: D1Database, events: NewNotification[]): Promise<void> {
  const others = events.filter((event) => event.recipientId !== event.actorId);
  await notificationsRepository.insertNotifications(db, others, new Date().toISOString());
}
