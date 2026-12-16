// LAYER 4 · repositories: labels of a workspace.
export type Label = { id: number; name: string; color: string; usage: number };

type LabelRow = { id: number; name: string; color: string; usage: number };

// usage only counts tasks the caller may see (assignedTo is null for roles that see everything).
const SELECT = `SELECT l.id, l.name, l.color,
  (SELECT COUNT(*) FROM task_labels tl JOIN tasks t ON t.id = tl.task_id
     WHERE tl.label_id = l.id AND (?1 IS NULL OR t.assignee_id = ?1)) AS usage
  FROM labels l`;

export async function listLabels(db: D1Database, workspaceId: number, assignedTo: number | null): Promise<Label[]> {
  const { results } = await db
    .prepare(`${SELECT} WHERE l.workspace_id = ?2 ORDER BY l.name COLLATE NOCASE, l.id`) // sql-safe: static SQL fragment
    .bind(assignedTo, workspaceId)
    .all<LabelRow>();
  return results;
}

export async function findLabel(db: D1Database, workspaceId: number, id: number): Promise<Label | null> {
  return db.prepare(`${SELECT} WHERE l.workspace_id = ?2 AND l.id = ?3`).bind(null, workspaceId, id).first<LabelRow>(); // sql-safe: static SQL fragment
}

export async function countLabels(db: D1Database, workspaceId: number): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS total FROM labels WHERE workspace_id = ?').bind(workspaceId).first<{ total: number }>();
  return row?.total ?? 0;
}

export async function labelKeyTaken(db: D1Database, workspaceId: number, nameKey: string, exceptId: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS found FROM labels WHERE workspace_id = ? AND name_key = ? AND id <> ?')
    .bind(workspaceId, nameKey, exceptId)
    .first();
  return row !== null;
}

export async function insertLabel(
  db: D1Database,
  workspaceId: number,
  input: { name: string; nameKey: string; color: string; now: string },
): Promise<number> {
  const result = await db
    .prepare('INSERT INTO labels (workspace_id, name, name_key, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(workspaceId, input.name, input.nameKey, input.color, input.now, input.now)
    .run();
  return result.meta.last_row_id;
}

export async function updateLabel(
  db: D1Database,
  id: number,
  input: { name: string; nameKey: string; color: string; now: string },
): Promise<void> {
  await db
    .prepare('UPDATE labels SET name = ?, name_key = ?, color = ?, updated_at = ? WHERE id = ?')
    .bind(input.name, input.nameKey, input.color, input.now, id)
    .run();
}

// Removed from every task by ON DELETE CASCADE on task_labels.
export async function deleteLabel(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM labels WHERE id = ?').bind(id).run();
}
