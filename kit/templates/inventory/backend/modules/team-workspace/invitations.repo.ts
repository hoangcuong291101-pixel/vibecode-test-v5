// LAYER 4 · repositories: workspace invitations (by username).
import { emitNotifications } from '../../core/hooks';
import { avatarUrl } from '../auth/index';
import type { UserRef } from '../auth/index';

export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'revoked';

export type Invitation = {
  id: number;
  workspace: { id: number; name: string; color: string };
  invitedBy: UserRef;
  invitee: UserRef & { username: string };
  status: InvitationStatus;
  createdAt: string;
  respondedAt: string | null;
};

type InvitationRow = {
  id: number;
  workspace_id: number;
  workspace_name: string;
  workspace_color: string;
  invited_by: number;
  inviter_name: string;
  inviter_av: number | null;
  invitee_id: number;
  invitee_name: string;
  invitee_av: number | null;
  invitee_username: string;
  status: InvitationStatus;
  created_at: string;
  responded_at: string | null;
};

const SELECT = `
  SELECT i.id, i.workspace_id, w.name AS workspace_name, w.color AS workspace_color,
    i.invited_by, a.display_name AS inviter_name, a.avatar_file_id AS inviter_av,
    i.invitee_id, b.display_name AS invitee_name, b.avatar_file_id AS invitee_av, b.username AS invitee_username,
    i.status, i.created_at, i.responded_at
  FROM workspace_invitations i
  JOIN workspaces w ON w.id = i.workspace_id
  JOIN users a ON a.id = i.invited_by
  JOIN users b ON b.id = i.invitee_id`;

const toInvitation = (row: InvitationRow): Invitation => ({
  id: row.id,
  workspace: { id: row.workspace_id, name: row.workspace_name, color: row.workspace_color },
  invitedBy: { id: row.invited_by, displayName: row.inviter_name, avatarUrl: avatarUrl(row.invited_by, row.inviter_av) },
  invitee: { id: row.invitee_id, displayName: row.invitee_name, username: row.invitee_username, avatarUrl: avatarUrl(row.invitee_id, row.invitee_av) },
  status: row.status,
  createdAt: row.created_at,
  respondedAt: row.responded_at,
});

export async function findInvitation(db: D1Database, id: number): Promise<Invitation | null> {
  const row = await db.prepare(`${SELECT} WHERE i.id = ?`).bind(id).first<InvitationRow>(); // sql-safe: static SELECT clause
  return row ? toInvitation(row) : null;
}

export async function listPendingForInvitee(db: D1Database, userId: number): Promise<Invitation[]> {
  const { results } = await db
    .prepare(`${SELECT} WHERE i.invitee_id = ? AND i.status = 'pending' ORDER BY i.created_at DESC, i.id DESC`) // sql-safe: static SELECT clause
    .bind(userId)
    .all<InvitationRow>();
  return results.map(toInvitation);
}

export async function listPendingForWorkspace(db: D1Database, workspaceId: number): Promise<Invitation[]> {
  const { results } = await db
    .prepare(`${SELECT} WHERE i.workspace_id = ? AND i.status = 'pending' ORDER BY i.created_at DESC, i.id DESC`) // sql-safe: static SELECT clause
    .bind(workspaceId)
    .all<InvitationRow>();
  return results.map(toInvitation);
}

export async function hasPendingInvitation(db: D1Database, workspaceId: number, inviteeId: number): Promise<boolean> {
  const row = await db
    .prepare("SELECT 1 AS found FROM workspace_invitations WHERE workspace_id = ? AND invitee_id = ? AND status = 'pending'")
    .bind(workspaceId, inviteeId)
    .first();
  return row !== null;
}

export async function insertInvitation(
  db: D1Database,
  input: { workspaceId: number; invitedBy: number; inviteeId: number; now: string },
): Promise<number> {
  const result = await db
    .prepare('INSERT INTO workspace_invitations (workspace_id, invited_by, invitee_id, status, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(input.workspaceId, input.invitedBy, input.inviteeId, 'pending', input.now)
    .run();
  return result.meta.last_row_id;
}

export async function insertBatch(
  db: D1Database,
  input: { workspaceId: number; invitedBy: number; now: string; expiresAt: string },
  entries: { username: string; userId: number | null; nonce: string }[],
): Promise<void> {
  const { workspaceId, invitedBy, now, expiresAt } = input;
  const statements = entries.flatMap(entry => entry.userId === null ? [
    db.prepare(`INSERT INTO workspace_signup_invitations (workspace_id, invited_by, username, nonce, created_at, expires_at)
      VALUES (?, ?, ?, ?, ?, ?)`).bind(workspaceId, invitedBy, entry.username, entry.nonce, now, expiresAt),
  ] : [
    db.prepare(`INSERT INTO workspace_invitations (workspace_id, invited_by, invitee_id, status, created_at)
      VALUES (?, ?, ?, 'pending', ?)`).bind(workspaceId, invitedBy, entry.userId, now),
    ...emitNotifications(db, { afterInvitationInsert: true, createdAt: now }),
  ]);
  await db.batch(statements);
}

// Only a pending invitation changes; returns false when it was not pending any more.
export async function setInvitationStatus(
  db: D1Database,
  id: number,
  status: Exclude<InvitationStatus, 'pending'>,
  now: string,
): Promise<boolean> {
  const result = await db
    .prepare("UPDATE workspace_invitations SET status = ?, responded_at = ? WHERE id = ? AND status = 'pending'")
    .bind(status, now, id)
    .run();
  return result.meta.changes > 0;
}
