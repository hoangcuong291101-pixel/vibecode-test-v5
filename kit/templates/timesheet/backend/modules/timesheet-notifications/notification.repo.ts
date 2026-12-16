// LAYER 4 · repositories: notifications. employee_id NULL = the admin's inbox.
import type { NoticeKind } from '../../core/pure/timesheet/types';

export type NoticeRow = { id: number; kind: NoticeKind; message: string; link: string; createdAt: string; read: boolean };
const select = 'SELECT id, kind, message, link, created_at AS createdAt, is_read AS isRead FROM notifications';
const owner = (employeeId: number | null) => (employeeId === null ? 'employee_id IS NULL' : 'employee_id = ?');
const ownerArgs = (employeeId: number | null) => (employeeId === null ? [] : [employeeId]);
const toNotice = (row: Omit<NoticeRow, 'read'> & { isRead: number }): NoticeRow =>
  ({ id: row.id, kind: row.kind, message: row.message, link: row.link, createdAt: row.createdAt, read: row.isRead === 1 });

export async function listNotices(db: D1Database, employeeId: number | null, limit: number) {
  const [items, count] = await db.batch<Omit<NoticeRow, 'read'> & { isRead: number; n?: number }>([
    db.prepare(`${select} WHERE ${owner(employeeId)} ORDER BY created_at DESC, id DESC LIMIT ?`).bind(...ownerArgs(employeeId), limit), // sql-safe: owner() is a fixed condition with a bound placeholder
    db.prepare(`SELECT count(*) AS n FROM notifications WHERE ${owner(employeeId)} AND is_read = 0`).bind(...ownerArgs(employeeId)), // sql-safe: owner() is a fixed condition with a bound placeholder
  ]);
  return { items: items.results.map(toNotice), unread: Number(count.results[0]?.n ?? 0) };
}
export async function markNotice(db: D1Database, employeeId: number | null, id: number): Promise<NoticeRow | null> {
  const row = await db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND ${owner(employeeId)} RETURNING id, kind, message, link, created_at AS createdAt, is_read AS isRead`) // sql-safe: owner() is a fixed condition with a bound placeholder
    .bind(id, ...ownerArgs(employeeId)).first<Omit<NoticeRow, 'read'> & { isRead: number }>();
  return row ? toNotice(row) : null;
}
export async function markAllNotices(db: D1Database, employeeId: number | null) {
  await db.prepare(`UPDATE notifications SET is_read = 1 WHERE ${owner(employeeId)} AND is_read = 0`).bind(...ownerArgs(employeeId)).run(); // sql-safe: owner() is a fixed condition with a bound placeholder
}
export type NewNotice = { to: number | null; kind: NoticeKind; message: string; link: string; at: string };
export const insertNotice = (db: D1Database, notice: NewNotice) =>
  db.prepare('INSERT INTO notifications (employee_id, kind, message, link, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(notice.to, notice.kind, notice.message, notice.link, notice.at);
