// LAYER 4 · repositories: the ONLY place that touches D1, plain SQL. No business logic.
// A person as shown next to a task, comment, notification or invitation. avatarUrl is null without a picture.
export type UserRef = { id: number; displayName: string; avatarUrl: string | null };

// `fileId` is users.avatar_file_id, NULL without a picture. A new picture is a new file id, so the URL changes too.
export const avatarUrl = (_userId: number, fileId: number | null): string | null =>
  fileId === null ? null : `/api/files/${fileId}`;

export type UserRecord = {
  id: number;
  username: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  passwordIterations: number;
  failedAttempts: number;
  lockedUntil: string | null;
  avatarFileId: number | null;
  disabledAt: string | null;
};

type UserRow = {
  id: number;
  username: string;
  display_name: string;
  password_hash: string;
  password_salt: string;
  password_iterations: number;
  failed_attempts: number;
  locked_until: string | null;
  avatar_file_id: number | null;
  disabled_at: string | null;
};

const toUser = (row: UserRow): UserRecord => ({
  id: row.id,
  username: row.username,
  displayName: row.display_name,
  passwordHash: row.password_hash,
  passwordSalt: row.password_salt,
  passwordIterations: row.password_iterations,
  failedAttempts: row.failed_attempts,
  lockedUntil: row.locked_until,
  avatarFileId: row.avatar_file_id,
  disabledAt: row.disabled_at,
});

export async function findUserByUsername(db: D1Database, username: string): Promise<UserRecord | null> {
  const row = await db.prepare('SELECT * FROM users WHERE username = ?').bind(username).first<UserRow>();
  return row ? toUser(row) : null;
}

export async function findUserById(db: D1Database, id: number): Promise<UserRecord | null> {
  const row = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();
  return row ? toUser(row) : null;
}

export type NewUser = {
  username: string;
  displayName: string;
  passwordHash: string;
  passwordSalt: string;
  passwordIterations: number;
};

// Returns null when the username already exists: the UNIQUE constraint decides, also for simultaneous sign-ups.
export async function insertUser(db: D1Database, user: NewUser, now: string): Promise<number | null> {
  try {
    const result = await db
      .prepare(
        `INSERT INTO users (username, display_name, password_hash, password_salt, password_iterations, created_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .bind(user.username, user.displayName, user.passwordHash, user.passwordSalt, user.passwordIterations, now)
      .run();
    return result.meta.last_row_id;
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE')) return null;
    throw error;
  }
}

export async function saveFailedAttempts(
  db: D1Database,
  id: number,
  failedAttempts: number,
  lockedUntil: string | null,
): Promise<void> {
  await db
    .prepare('UPDATE users SET failed_attempts = ?, locked_until = ? WHERE id = ?')
    .bind(failedAttempts, lockedUntil, id)
    .run();
}

export async function resetFailedAttempts(db: D1Database, id: number): Promise<void> {
  await saveFailedAttempts(db, id, 0, null);
}

// Returns false when the username belongs to someone else (the UNIQUE constraint decides).
export async function updateProfile(db: D1Database, id: number, username: string, displayName: string): Promise<boolean> {
  try {
    await db.prepare('UPDATE users SET username = ?, display_name = ? WHERE id = ?').bind(username, displayName, id).run();
    return true;
  } catch (error) {
    if (error instanceof Error && error.message.includes('UNIQUE')) return false;
    throw error;
  }
}

export async function updatePassword(
  db: D1Database,
  id: number,
  password: { passwordHash: string; passwordSalt: string; passwordIterations: number },
): Promise<void> {
  await db
    .prepare('UPDATE users SET password_hash = ?, password_salt = ?, password_iterations = ?, failed_attempts = 0, locked_until = NULL WHERE id = ?')
    .bind(password.passwordHash, password.passwordSalt, password.passwordIterations, id)
    .run();
}

// disabledAt is the time the account was disabled, or null to enable it again.
export async function setDisabled(db: D1Database, id: number, disabledAt: string | null): Promise<void> {
  await db.prepare('UPDATE users SET disabled_at = ? WHERE id = ?').bind(disabledAt, id).run();
}

export async function setAvatarFile(db: D1Database, id: number, fileId: number | null): Promise<void> {
  await db.prepare('UPDATE users SET avatar_file_id = ? WHERE id = ?').bind(fileId, id).run();
}
