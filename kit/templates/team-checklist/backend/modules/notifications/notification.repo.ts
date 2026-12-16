// LAYER 4 · repositories: in-app notifications. Every read filters by recipient_id.
import { avatarUrl } from '../auth/index';
import type { UserRef } from '../auth/index';

export type NotificationType = 'invited' | 'invite_accepted' | 'invite_declined' | 'assigned' | 'commented' | 'status_changed';

export type Notification = {
  id: number;
  type: NotificationType;
  actor: UserRef;
  workspace: { id: number; name: string } | null;
  taskId: number | null;
  taskTitle: string | null;
  invitationId: number | null;
  readAt: string | null;
  createdAt: string;
};

export type NewNotification = {
  recipientId: number;
  actorId: number;
  type: NotificationType;
  workspaceId: number | null;
  taskId?: number | null;
  invitationId?: number | null;
};

type NotificationRow = {
  id: number;
  type: NotificationType;
  actor_id: number;
  actor_name: string;
  actor_av: number | null;
  workspace_id: number | null;
  workspace_name: string | null;
  task_id: number | null;
  task_title: string | null;
  invitation_id: number | null;
  read_at: string | null;
  created_at: string;
};

// Task titles (and visibility filtering) are enriched via backend/core/hooks by task-checklist--notifications.
const SELECT = `SELECT n.id, n.type, n.actor_id, a.display_name AS actor_name, a.avatar_file_id AS actor_av, n.workspace_id, w.name AS workspace_name,
    n.task_id, NULL AS task_title, n.invitation_id, n.read_at, n.created_at
  FROM notifications n
  JOIN users a ON a.id = n.actor_id
  LEFT JOIN workspaces w ON w.id = n.workspace_id`;

const toNotification = (row: NotificationRow): Notification => ({
  id: row.id,
  type: row.type,
  actor: { id: row.actor_id, displayName: row.actor_name, avatarUrl: avatarUrl(row.actor_id, row.actor_av) },
  workspace: row.workspace_id === null ? null : { id: row.workspace_id, name: row.workspace_name ?? '' },
  taskId: row.task_id,
  taskTitle: row.task_title,
  invitationId: row.invitation_id,
  readAt: row.read_at,
  createdAt: row.created_at,
});

export async function listNotifications(db: D1Database, userId: number, limit: number, offset: number): Promise<Notification[]> {
  const { results } = await db
    .prepare(`${SELECT} WHERE n.recipient_id = ?1 ORDER BY n.created_at DESC, n.id DESC LIMIT ?2 OFFSET ?3`) // sql-safe: static SELECT clause
    .bind(userId, limit, offset)
    .all<NotificationRow>();
  return results.map(toNotification);
}

export async function findNotification(db: D1Database, userId: number, id: number): Promise<Notification | null> {
  const row = await db
    .prepare(`${SELECT} WHERE n.recipient_id = ?1 AND n.id = ?2`) // sql-safe: static SELECT clause
    .bind(userId, id)
    .first<NotificationRow>();
  return row ? toNotification(row) : null;
}

export async function countNotifications(db: D1Database, userId: number): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS total FROM notifications WHERE recipient_id = ?')
    .bind(userId)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

export async function countUnread(db: D1Database, userId: number): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS total FROM notifications WHERE recipient_id = ? AND read_at IS NULL')
    .bind(userId)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

export async function markRead(db: D1Database, userId: number, id: number, now: string): Promise<void> {
  await db
    .prepare('UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE recipient_id = ? AND id = ?')
    .bind(now, userId, id)
    .run();
}

export async function markAllRead(db: D1Database, userId: number, now: string): Promise<void> {
  await db.prepare('UPDATE notifications SET read_at = ? WHERE recipient_id = ? AND read_at IS NULL').bind(now, userId).run();
}

export async function insertNotifications(db: D1Database, items: NewNotification[], now: string): Promise<void> {
  if (items.length === 0) return;
  await db.batch(
    items.map((item) =>
      db
        .prepare(
          `INSERT INTO notifications (recipient_id, actor_id, type, workspace_id, task_id, invitation_id, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(item.recipientId, item.actorId, item.type, item.workspaceId, item.taskId ?? null, item.invitationId ?? null, now),
    ),
  );
}

// Runs immediately after the invitation INSERT in the same D1 batch.
export function recordInsertedInvitation(db: D1Database, createdAt: string): D1PreparedStatement {
  return db.prepare(`INSERT INTO notifications (recipient_id, actor_id, type, workspace_id, invitation_id, created_at)
    SELECT invitee_id, invited_by, 'invited', workspace_id, id, ? FROM workspace_invitations
    WHERE id = last_insert_rowid() AND changes() = 1`).bind(createdAt);
}
