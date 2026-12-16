// LAYER 4 · repositories: the ONLY place that touches D1, plain SQL. Workspaces and their members.
import type { Role } from '../../core/helpers/workspace-roles';
import { avatarUrl } from '../auth/index';

export type Workspace = {
  id: number;
  name: string;
  color: string;
  role: Role;
  memberCount: number;
  openTaskCount: number;
  overdueCount: number;
  unassignedCount: number;
  createdAt: string;
};

export type Member = {
  userId: number;
  displayName: string;
  username: string;
  avatarUrl: string | null;
  role: Role;
  joinedAt: string;
  isMe: boolean;
  openTaskCount: number;
  overdueCount: number;
  managed: boolean;
  disabled: boolean;
};

type WorkspaceRow = {
  id: number;
  name: string;
  color: string;
  role: Role;
  member_count: number;
  open_task_count: number;
  overdue_count: number;
  unassigned_count: number;
  created_at: string;
};

type MemberRow = { user_id: number; display_name: string; username: string; avatar_file_id: number | null; role: Role; joined_at: string; open_count: number; overdue_count: number; managed: number; disabled: number };

const WORKSPACE_SELECT = `
  SELECT w.id, w.name, w.color, m.role, w.created_at,
    (SELECT COUNT(*) FROM workspace_members x WHERE x.workspace_id = w.id) AS member_count,
    0 AS open_task_count,
    0 AS overdue_count,
    0 AS unassigned_count
  FROM workspaces w JOIN workspace_members m ON m.workspace_id = w.id AND m.user_id = ?`;

const toWorkspace = (row: WorkspaceRow): Workspace => ({
  id: row.id,
  name: row.name,
  color: row.color,
  role: row.role,
  memberCount: row.member_count,
  openTaskCount: row.open_task_count,
  overdueCount: row.overdue_count,
  unassignedCount: row.unassigned_count,
  createdAt: row.created_at,
});

export async function findMembership(db: D1Database, workspaceId: number, userId: number): Promise<Role | null> {
  const row = await db
    .prepare('SELECT role FROM workspace_members WHERE workspace_id = ? AND user_id = ?')
    .bind(workspaceId, userId)
    .first<{ role: Role }>();
  return row?.role ?? null;
}

export async function listWorkspaces(db: D1Database, userId: number, managedOnly: boolean): Promise<Workspace[]> {
  const filter = managedOnly ? "WHERE m.role IN ('owner', 'manager')" : '';
  const { results } = await db
    .prepare(`${WORKSPACE_SELECT} ${filter} ORDER BY w.name COLLATE NOCASE, w.id`)
    .bind(userId)
    .all<WorkspaceRow>();
  return results.map(toWorkspace);
}

export async function findWorkspace(db: D1Database, workspaceId: number, userId: number): Promise<Workspace | null> {
  const row = await db.prepare(`${WORKSPACE_SELECT} WHERE w.id = ?`).bind(userId, workspaceId).first<WorkspaceRow>();
  return row ? toWorkspace(row) : null;
}

export async function findWorkspaceName(db: D1Database, workspaceId: number): Promise<string | null> {
  const row = await db.prepare('SELECT name FROM workspaces WHERE id = ?').bind(workspaceId).first<{ name: string }>();
  return row?.name ?? null;
}

export async function countUserWorkspaces(db: D1Database, userId: number): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS total FROM workspace_members WHERE user_id = ?')
    .bind(userId)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

export async function countMembers(db: D1Database, workspaceId: number): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS total FROM workspace_members WHERE workspace_id = ?')
    .bind(workspaceId)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

// Creates the workspace and its owner row together.
export async function insertWorkspace(
  db: D1Database,
  userId: number,
  input: { name: string; color: string; now: string },
): Promise<number> {
  const [created] = await db.batch([
    db
      .prepare('INSERT INTO workspaces (name, color, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .bind(input.name, input.color, userId, input.now, input.now),
    db
      .prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (last_insert_rowid(), ?, 'owner', ?)")
      .bind(userId, input.now),
  ]);
  return created.meta.last_row_id;
}

export async function updateWorkspace(
  db: D1Database,
  workspaceId: number,
  actorId: number,
  input: { name: string; color: string; now: string },
): Promise<boolean> {
  const result = await db
    .prepare(`UPDATE workspaces SET name = ?, color = ?, updated_at = ? WHERE id = ?
      AND EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = workspaces.id AND user_id = ?)`)
    .bind(input.name, input.color, input.now, workspaceId, actorId)
    .run();
  return result.meta.changes === 1;
}

// Members, invitations and every table that references the workspace go with it (ON DELETE CASCADE).
export async function deleteWorkspace(db: D1Database, workspaceId: number, actorId: number): Promise<boolean> {
  const result = await db.prepare(`DELETE FROM workspaces WHERE id = ?
    AND EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = workspaces.id AND user_id = ? AND role = 'owner')`)
    .bind(workspaceId, actorId).run();
  return result.meta.changes > 0;
}

export async function listMembers(db: D1Database, workspaceId: number, callerId: number): Promise<Member[]> {
  const { results } = await db
    .prepare(
      `SELECT m.user_id, u.display_name, u.username, u.avatar_file_id, m.role, m.joined_at,
              0 AS open_count,
              0 AS overdue_count,
              (g.user_id IS NOT NULL) AS managed,
              (u.disabled_at IS NOT NULL) AS disabled
       FROM workspace_members m JOIN users u ON u.id = m.user_id
       LEFT JOIN workspace_managed_accounts g ON g.user_id = m.user_id AND g.workspace_id = m.workspace_id
       WHERE m.workspace_id = ?
       ORDER BY CASE m.role WHEN 'owner' THEN 0 ELSE 1 END, u.display_name COLLATE NOCASE, u.id`,
    )
    .bind(workspaceId)
    .all<MemberRow>();
  return results.map((row) => toMember(row, callerId));
}

export async function findMember(db: D1Database, workspaceId: number, userId: number, callerId: number): Promise<Member | null> {
  const row = await db
    .prepare(
      `SELECT m.user_id, u.display_name, u.username, u.avatar_file_id, m.role, m.joined_at,
              0 AS open_count,
              0 AS overdue_count,
              (g.user_id IS NOT NULL) AS managed,
              (u.disabled_at IS NOT NULL) AS disabled
       FROM workspace_members m JOIN users u ON u.id = m.user_id
       LEFT JOIN workspace_managed_accounts g ON g.user_id = m.user_id AND g.workspace_id = m.workspace_id
       WHERE m.workspace_id = ? AND m.user_id = ?`,
    )
    .bind(workspaceId, userId)
    .first<MemberRow>();
  return row ? toMember(row, callerId) : null;
}

const toMember = (row: MemberRow, callerId: number): Member => ({
  userId: row.user_id,
  displayName: row.display_name,
  username: row.username,
  avatarUrl: avatarUrl(row.user_id, row.avatar_file_id),
  role: row.role,
  joinedAt: row.joined_at,
  isMe: row.user_id === callerId,
  openTaskCount: row.open_count,
  overdueCount: row.overdue_count,
  managed: row.managed === 1,
  disabled: row.disabled === 1,
});

export async function setMemberRole(db: D1Database, workspaceId: number, actorId: number, userId: number, role: string): Promise<boolean> {
  const result = await db
    .prepare(`UPDATE workspace_members SET role = ? WHERE workspace_id = ? AND user_id = ? AND role <> 'owner'
      AND EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ?)`)
    .bind(role, workspaceId, userId, workspaceId, actorId)
    .run();
  return result.meta.changes === 1;
}

export async function transferOwnership(db: D1Database, workspaceId: number, currentOwner: number, nextOwner: number, formerOwnerRole: string): Promise<boolean> {
  const [, promotion] = await db.batch([
    db.prepare(`UPDATE workspace_members SET role = ?
      WHERE workspace_id = ? AND user_id = ? AND role = 'owner'
        AND EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = ? AND user_id = ? AND role <> 'owner')`)
      .bind(formerOwnerRole, workspaceId, currentOwner, workspaceId, nextOwner),
    db.prepare(`UPDATE workspace_members SET role = 'owner'
      WHERE changes() = 1 AND workspace_id = ? AND user_id = ?`)
      .bind(workspaceId, nextOwner),
  ]);
  return promotion.meta.changes === 1;
}

export async function removeMember(db: D1Database, workspaceId: number, actorId: number, userId: number): Promise<boolean> {
  const mayRemove = `(?1 = ?2 OR EXISTS (SELECT 1 FROM workspace_members WHERE workspace_id = ?3 AND user_id = ?1))`;
  const removed = await db
    .prepare(`DELETE FROM workspace_members WHERE workspace_id = ?3 AND user_id = ?2 AND role <> 'owner' AND ${mayRemove}`) // sql-safe: static condition clause
    .bind(actorId, userId, workspaceId)
    .run();
  return removed.meta.changes === 1;
}

export async function addMember(db: D1Database, workspaceId: number, userId: number, role: string, now: string): Promise<void> {
  await db
    .prepare('INSERT OR IGNORE INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)')
    .bind(workspaceId, userId, role, now)
    .run();
}

// Roles of the given users inside the workspace (people who are not members are left out).
export async function listRolesOf(
  db: D1Database,
  workspaceId: number,
  userIds: number[],
): Promise<{ userId: number; role: Role }[]> {
  if (userIds.length === 0) return [];
  const marks = userIds.map(() => '?').join(', ');
  const { results } = await db
    .prepare(`SELECT user_id, role FROM workspace_members WHERE workspace_id = ? AND user_id IN (${marks})`) // sql-safe: placeholder list
    .bind(workspaceId, ...userIds)
    .all<{ user_id: number; role: Role }>();
  return results.map((row) => ({ userId: row.user_id, role: row.role }));
}

export async function insertManagedAccount(db: D1Database, workspaceId: number, userId: number, createdBy: number, now: string): Promise<void> {
  await db
    .prepare('INSERT INTO workspace_managed_accounts (user_id, workspace_id, created_by, created_at) VALUES (?, ?, ?, ?)')
    .bind(userId, workspaceId, createdBy, now)
    .run();
}

// True when this workspace created the account (self-registered or other workspaces' accounts are false).
export async function isManagedBy(db: D1Database, workspaceId: number, userId: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS found FROM workspace_managed_accounts WHERE workspace_id = ? AND user_id = ?')
    .bind(workspaceId, userId)
    .first<{ found: number }>();
  return row !== null;
}
