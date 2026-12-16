// LAYER 4 · repositories: the ONLY place that touches D1, plain SQL. No business logic.
export type SessionRecord = {
  id: number;
  userId: number;
  expiresAt: string;
  renewedAt: string;
};

type SessionRow = { id: number; user_id: number; expires_at: string; renewed_at: string };

type NewSession = { userId: number; tokenHash: string; expiresAt: string; now: string };

export async function insertSession(db: D1Database, session: NewSession): Promise<void> {
  await db
    .prepare(
      'INSERT INTO sessions (user_id, token_hash, expires_at, renewed_at, created_at) VALUES (?, ?, ?, ?, ?)',
    )
    .bind(session.userId, session.tokenHash, session.expiresAt, session.now, session.now)
    .run();
}

export async function findSessionByTokenHash(db: D1Database, tokenHash: string): Promise<SessionRecord | null> {
  const row = await db
    .prepare('SELECT id, user_id, expires_at, renewed_at FROM sessions WHERE token_hash = ?')
    .bind(tokenHash)
    .first<SessionRow>();
  if (!row) return null;
  return { id: row.id, userId: row.user_id, expiresAt: row.expires_at, renewedAt: row.renewed_at };
}

export async function renewSession(db: D1Database, id: number, expiresAt: string, now: string): Promise<void> {
  await db.prepare('UPDATE sessions SET expires_at = ?, renewed_at = ? WHERE id = ?').bind(expiresAt, now, id).run();
}

export async function deleteSessionById(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE id = ?').bind(id).run();
}

export async function deleteSessionByTokenHash(db: D1Database, tokenHash: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE token_hash = ?').bind(tokenHash).run();
}

// Signs out every other device: all sessions of the user except the one with this token.
export async function deleteOtherSessions(db: D1Database, userId: number, keepTokenHash: string): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE user_id = ? AND token_hash <> ?').bind(userId, keepTokenHash).run();
}

// Signs the user out everywhere (password reset, disabled account).
export async function deleteAllSessions(db: D1Database, userId: number): Promise<void> {
  await db.prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run();
}
