import { emitNotifications } from '../../core/hooks';
import type { NewUser } from '../auth/index';

export type SignupInvitation = { id: number; workspaceId: number; workspaceName: string; username: string; nonce: string; expiresAt: string; createdAt: string; hasAccount: boolean };
type PendingRow = { id: number; workspace_id: number; workspace_name: string; username: string; nonce: string; expires_at: string; created_at: string; has_account: number };
const SELECT = `SELECT i.*, w.name AS workspace_name,
  EXISTS (SELECT 1 FROM users u WHERE u.username = i.username) AS has_account
  FROM workspace_signup_invitations i JOIN workspaces w ON w.id = i.workspace_id`;

const map = (row: PendingRow): SignupInvitation => ({
  id: row.id, workspaceId: row.workspace_id, workspaceName: row.workspace_name, username: row.username,
  nonce: row.nonce, expiresAt: row.expires_at, createdAt: row.created_at, hasAccount: row.has_account === 1,
});

export async function findByNonce(db: D1Database, nonce: string): Promise<SignupInvitation | null> {
  const row = await db.prepare(`${SELECT} WHERE i.nonce = ?`).bind(nonce).first<PendingRow>(); // sql-safe: static SELECT clause
  return row ? map(row) : null;
}

export async function listSignupInvitations(db: D1Database, workspaceId: number): Promise<SignupInvitation[]> {
  const { results } = await db.prepare(`${SELECT} WHERE i.workspace_id = ? ORDER BY i.id DESC`).bind(workspaceId).all<PendingRow>(); // sql-safe: static SELECT clause
  return results.map(map);
}

export async function revokeSignupInvitation(db: D1Database, workspaceId: number, id: number): Promise<boolean> {
  const result = await db.prepare('DELETE FROM workspace_signup_invitations WHERE workspace_id = ? AND id = ?').bind(workspaceId, id).run();
  return result.meta.changes === 1;
}

export async function getSigningKey(db: D1Database): Promise<string> {
  const row = await db.prepare('SELECT secret FROM invitation_signing_key WHERE id = 1').first<{ secret: string }>();
  if (!row) throw new Error('Missing invitation signing key');
  return row.secret;
}

export async function allowLookup(db: D1Database, userId: number, minute: number): Promise<boolean> {
  return Boolean(await db.prepare(`INSERT INTO invitation_lookup_limits (user_id, minute, queries) VALUES (?, ?, 1)
    ON CONFLICT (user_id) DO UPDATE SET minute = excluded.minute,
      queries = CASE WHEN minute = excluded.minute THEN queries + 1 ELSE 1 END
    WHERE minute <> excluded.minute OR queries < 60 RETURNING user_id`).bind(userId, minute).first());
}

export async function claimInvitation(db: D1Database, invite: SignupInvitation, user: NewUser, now: string): Promise<number | null> {
  const [created] = await db.batch<{ id: number }>([
    db.prepare(`INSERT INTO users (username, display_name, password_hash, password_salt, password_iterations, created_at)
      SELECT w.username, ?, ?, ?, ?, ? FROM workspace_signup_invitations w WHERE w.id = ? AND w.nonce = ? AND w.expires_at > ?
      ON CONFLICT (username) DO NOTHING RETURNING id`)
      .bind(user.displayName, user.passwordHash, user.passwordSalt, user.passwordIterations, now, invite.id, invite.nonce, now),
    db.prepare(`INSERT INTO workspace_invitations (workspace_id, invited_by, invitee_id, status, created_at)
      SELECT workspace_id, invited_by, last_insert_rowid(), 'pending', ? FROM workspace_signup_invitations WHERE id = ? AND changes() = 1`)
      .bind(now, invite.id),
    ...emitNotifications(db, { afterInvitationInsert: true, createdAt: now }),
    db.prepare('DELETE FROM workspace_signup_invitations WHERE id = ? AND changes() = 1').bind(invite.id),
  ]);
  return created.results[0]?.id ?? null;
}
