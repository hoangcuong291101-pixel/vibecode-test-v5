// LAYER 4 · repositories: personal notes. Every query filters by user_id: nobody sees another person's notes.
export type Note = { id: number; title: string; body: string; createdAt: string; updatedAt: string };

type NoteRow = { id: number; title: string; body: string; created_at: string; updated_at: string };

const COLUMNS = 'id, title, body, created_at, updated_at';

const toNote = (row: NoteRow): Note => ({
  id: row.id,
  title: row.title,
  body: row.body,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export async function listNotes(db: D1Database, userId: number, searchTerm: string | null): Promise<Note[]> {
  const { results } = await db
    .prepare(`SELECT ${COLUMNS} FROM personal_notes WHERE user_id = ?1 AND (?2 IS NULL OR instr(search_text, ?2) > 0) ORDER BY updated_at DESC, id DESC LIMIT 500`) // sql-safe: static SQL fragment
    .bind(userId, searchTerm)
    .all<NoteRow>();
  return results.map(toNote);
}

export async function findNote(db: D1Database, userId: number, id: number): Promise<Note | null> {
  const row = await db
    .prepare(`SELECT ${COLUMNS} FROM personal_notes WHERE user_id = ? AND id = ?`) // sql-safe: static SQL fragment
    .bind(userId, id)
    .first<NoteRow>();
  return row ? toNote(row) : null;
}

export async function insertNote(
  db: D1Database,
  userId: number,
  input: { title: string; body: string; searchText: string; now: string },
): Promise<number> {
  const result = await db
    .prepare('INSERT INTO personal_notes (user_id, title, body, search_text, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(userId, input.title, input.body, input.searchText, input.now, input.now)
    .run();
  return result.meta.last_row_id;
}

export async function updateNote(
  db: D1Database,
  userId: number,
  id: number,
  input: { title: string; body: string; searchText: string; now: string },
): Promise<boolean> {
  const result = await db
    .prepare('UPDATE personal_notes SET title = ?, body = ?, search_text = ?, updated_at = ? WHERE user_id = ? AND id = ?')
    .bind(input.title, input.body, input.searchText, input.now, userId, id)
    .run();
  return result.meta.changes > 0;
}

export async function deleteNote(db: D1Database, userId: number, id: number): Promise<boolean> {
  const result = await db.prepare('DELETE FROM personal_notes WHERE user_id = ? AND id = ?').bind(userId, id).run();
  return result.meta.changes > 0;
}
