import { avatarUrl } from '../auth/index';
import type { FollowUpTab } from './follow-ups.schema';

export type FollowUpDto = {
  id: number;
  contactId: number;
  contactName: string;
  contactCompany: string;
  ownerId: number;
  ownerName: string;
  ownerAvatarUrl: string | null;
  title: string;
  dueDate: string;
  dueTime: string;
  doneAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type FollowUpCounts = Record<FollowUpTab, number>;

type FollowUpRow = {
  id: number;
  contact_id: number;
  contact_name: string;
  contact_company: string;
  owner_id: number;
  owner_name: string;
  owner_avatar_file_id: number | null;
  title: string;
  due_date: string;
  due_time: string;
  done_at: string | null;
  created_at: string;
  updated_at: string;
};

const SELECT_FOLLOW_UP = `
  SELECT f.id, f.contact_id, c.name AS contact_name, c.company AS contact_company,
    f.owner_id, u.display_name AS owner_name, u.avatar_file_id AS owner_avatar_file_id,
    f.title, f.due_date, f.due_time, f.done_at, f.created_at, f.updated_at
  FROM follow_ups f
  JOIN contacts c ON c.id = f.contact_id
  JOIN users u ON u.id = f.owner_id
`;

export function vnTodayDate(): string {
  return new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
}

function toDto(row: FollowUpRow): FollowUpDto {
  return {
    id: row.id,
    contactId: row.contact_id,
    contactName: row.contact_name,
    contactCompany: row.contact_company,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    ownerAvatarUrl: avatarUrl(row.owner_id, row.owner_avatar_file_id),
    title: row.title,
    dueDate: row.due_date,
    dueTime: row.due_time,
    doneAt: row.done_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function contactExistsInWorkspace(db: D1Database, workspaceId: number, contactId: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS ok FROM contacts WHERE workspace_id = ? AND id = ?')
    .bind(workspaceId, contactId)
    .first<{ ok: number }>();
  return Boolean(row);
}

export async function isWorkspaceMember(db: D1Database, workspaceId: number, userId: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS ok FROM workspace_members WHERE workspace_id = ? AND user_id = ?')
    .bind(workspaceId, userId)
    .first<{ ok: number }>();
  return Boolean(row);
}

export async function getFollowUpById(db: D1Database, workspaceId: number, id: number): Promise<FollowUpDto | null> {
  const row = await db
    .prepare(`${SELECT_FOLLOW_UP} WHERE f.workspace_id = ? AND f.id = ?`)
    .bind(workspaceId, id)
    .first<FollowUpRow>();
  return row ? toDto(row) : null;
}

export async function listFollowUps(
  db: D1Database,
  workspaceId: number,
  ownerId: number,
  tab: FollowUpTab,
): Promise<{ items: FollowUpDto[]; counts: FollowUpCounts }> {
  const today = vnTodayDate();

  const countsRow = await db
    .prepare(
      `SELECT
         SUM(CASE WHEN done_at IS NULL AND due_date = ? THEN 1 ELSE 0 END) AS today_cnt,
         SUM(CASE WHEN done_at IS NULL AND due_date < ? THEN 1 ELSE 0 END) AS overdue_cnt,
         SUM(CASE WHEN done_at IS NULL AND due_date > ? THEN 1 ELSE 0 END) AS upcoming_cnt,
         SUM(CASE WHEN done_at IS NOT NULL THEN 1 ELSE 0 END) AS done_cnt
       FROM follow_ups
       WHERE workspace_id = ? AND owner_id = ?`,
    )
    .bind(today, today, today, workspaceId, ownerId)
    .first<{ today_cnt: number | null; overdue_cnt: number | null; upcoming_cnt: number | null; done_cnt: number | null }>();

  const tabCondition =
    tab === 'today'
      ? 'f.done_at IS NULL AND f.due_date = ?'
      : tab === 'overdue'
        ? 'f.done_at IS NULL AND f.due_date < ?'
        : tab === 'upcoming'
          ? 'f.done_at IS NULL AND f.due_date > ?'
          : 'f.done_at IS NOT NULL';

  const order = tab === 'done' ? 'f.done_at DESC, f.id DESC' : 'f.due_date ASC, f.due_time ASC, f.id ASC';
  const stmt =
    tab === 'done'
      ? db.prepare(`${SELECT_FOLLOW_UP} WHERE f.workspace_id = ? AND f.owner_id = ? AND ${tabCondition} ORDER BY ${order}`).bind(workspaceId, ownerId) // sql-safe: static tabCondition and order
      : db.prepare(`${SELECT_FOLLOW_UP} WHERE f.workspace_id = ? AND f.owner_id = ? AND ${tabCondition} ORDER BY ${order}`).bind(workspaceId, ownerId, today); // sql-safe: static tabCondition and order

  const { results } = await stmt.all<FollowUpRow>();
  return {
    items: results.map(toDto),
    counts: {
      today: countsRow?.today_cnt ?? 0,
      overdue: countsRow?.overdue_cnt ?? 0,
      upcoming: countsRow?.upcoming_cnt ?? 0,
      done: countsRow?.done_cnt ?? 0,
    },
  };
}

export async function listFollowUpsByContact(db: D1Database, workspaceId: number, contactId: number): Promise<FollowUpDto[]> {
  const { results } = await db
    .prepare(`${SELECT_FOLLOW_UP} WHERE f.workspace_id = ? AND f.contact_id = ? ORDER BY (f.done_at IS NOT NULL) ASC, f.due_date ASC, f.id DESC`)
    .bind(workspaceId, contactId)
    .all<FollowUpRow>();
  return results.map(toDto);
}

export async function createFollowUp(
  db: D1Database,
  workspaceId: number,
  createdBy: number,
  data: { contactId: number; ownerId: number; title: string; dueDate: string; dueTime: string },
): Promise<FollowUpDto> {
  const now = new Date().toISOString();
  const res = await db
    .prepare(
      `INSERT INTO follow_ups (workspace_id, contact_id, owner_id, title, due_date, due_time, done_at, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?, ?)`,
    )
    .bind(workspaceId, data.contactId, data.ownerId, data.title, data.dueDate, data.dueTime, createdBy, now, now)
    .run();
  const created = await getFollowUpById(db, workspaceId, Number(res.meta.last_row_id));
  if (!created) throw new Error('Không thể đọc nhắc việc vừa tạo.');
  return created;
}

export async function updateFollowUp(
  db: D1Database,
  workspaceId: number,
  id: number,
  current: FollowUpDto,
  patch: { contactId?: number; ownerId?: number; title?: string; dueDate?: string; dueTime?: string; done?: boolean },
): Promise<FollowUpDto> {
  const now = new Date().toISOString();
  const doneAt = patch.done === undefined ? current.doneAt : patch.done ? (current.doneAt ?? now) : null;
  await db
    .prepare(
      `UPDATE follow_ups
       SET contact_id = ?, owner_id = ?, title = ?, due_date = ?, due_time = ?, done_at = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
    )
    .bind(
      patch.contactId ?? current.contactId,
      patch.ownerId ?? current.ownerId,
      patch.title?.trim() ?? current.title,
      patch.dueDate ?? current.dueDate,
      patch.dueTime ?? current.dueTime,
      doneAt,
      now,
      workspaceId,
      id,
    )
    .run();
  const updated = await getFollowUpById(db, workspaceId, id);
  if (!updated) throw new Error('Không thể đọc nhắc việc vừa cập nhật.');
  return updated;
}

export async function deleteFollowUp(db: D1Database, workspaceId: number, id: number): Promise<void> {
  await db.prepare('DELETE FROM follow_ups WHERE workspace_id = ? AND id = ?').bind(workspaceId, id).run();
}
