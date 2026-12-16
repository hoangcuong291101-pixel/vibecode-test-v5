export type InviteLookup = {
  workspaceId: number;
  workspaceName: string;
  memberCount: number;
};

export async function findActiveCode(db: D1Database, workspaceId: number): Promise<{ code: string; createdAt: string } | null> {
  const row = await db
    .prepare(
      `SELECT invite_code, created_at FROM shop_invite_codes
       WHERE workspace_id = ? AND revoked_at IS NULL
       ORDER BY id DESC LIMIT 1`,
    )
    .bind(workspaceId)
    .first<{ invite_code: string; created_at: string }>();
  return row ? { code: row.invite_code, createdAt: row.created_at } : null;
}

export async function replaceCode(
  db: D1Database,
  input: { workspaceId: number; userId: number; code: string; now: string },
): Promise<void> {
  await db.batch([
    db
      .prepare('UPDATE shop_invite_codes SET revoked_at = ? WHERE workspace_id = ? AND revoked_at IS NULL')
      .bind(input.now, input.workspaceId),
    db
      .prepare('INSERT INTO shop_invite_codes (workspace_id, invite_code, created_by, created_at) VALUES (?, ?, ?, ?)')
      .bind(input.workspaceId, input.code, input.userId, input.now),
  ]);
}

export async function findActiveByCode(db: D1Database, code: string): Promise<InviteLookup | null> {
  const row = await db
    .prepare(
      `SELECT i.workspace_id, w.name AS workspace_name,
              (SELECT COUNT(*) FROM workspace_members m WHERE m.workspace_id = w.id) AS member_count
       FROM shop_invite_codes i
       JOIN workspaces w ON w.id = i.workspace_id
       WHERE i.invite_code = ? AND i.revoked_at IS NULL`,
    )
    .bind(code)
    .first<{ workspace_id: number; workspace_name: string; member_count: number }>();
  if (!row) return null;
  return { workspaceId: row.workspace_id, workspaceName: row.workspace_name, memberCount: Number(row.member_count) };
}

export async function countWorkspacesOf(db: D1Database, userId: number): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS n FROM workspace_members WHERE user_id = ?')
    .bind(userId)
    .first<{ n: number }>();
  return Number(row?.n ?? 0);
}

export async function addMember(
  db: D1Database,
  input: { workspaceId: number; userId: number; role: string; now: string },
): Promise<void> {
  await db
    .prepare('INSERT OR IGNORE INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)')
    .bind(input.workspaceId, input.userId, input.role, input.now)
    .run();
}
