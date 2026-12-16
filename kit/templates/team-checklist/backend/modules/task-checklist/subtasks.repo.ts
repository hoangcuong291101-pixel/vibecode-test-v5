// LAYER 4 · repositories: subtasks. The service loads the parent task through the visibility filter first.
export type Subtask = { id: number; taskId: number; title: string; done: boolean; position: number };
export type NewSubtask = { title: string; done: boolean };

type SubtaskRow = { id: number; task_id: number; title: string; done: number; position: number };

const toSubtask = (row: SubtaskRow): Subtask => ({
  id: row.id,
  taskId: row.task_id,
  title: row.title,
  done: row.done === 1,
  position: row.position,
});

export async function listSubtasks(db: D1Database, taskId: number): Promise<Subtask[]> {
  const { results } = await db
    .prepare('SELECT id, task_id, title, done, position FROM subtasks WHERE task_id = ? ORDER BY position, id')
    .bind(taskId)
    .all<SubtaskRow>();
  return results.map(toSubtask);
}

export async function findSubtask(db: D1Database, workspaceId: number, id: number): Promise<Subtask | null> {
  const row = await db
    .prepare('SELECT id, task_id, title, done, position FROM subtasks WHERE id = ? AND workspace_id = ?')
    .bind(id, workspaceId)
    .first<SubtaskRow>();
  return row ? toSubtask(row) : null;
}

export async function countSubtasks(db: D1Database, taskId: number): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS total FROM subtasks WHERE task_id = ?').bind(taskId).first<{ total: number }>();
  return row?.total ?? 0;
}

export async function insertSubtask(db: D1Database, workspaceId: number, taskId: number, title: string, now: string): Promise<Subtask> {
  const row = await db
    .prepare(
      `INSERT INTO subtasks (workspace_id, task_id, title, done, position, created_at, updated_at)
       VALUES (?1, ?2, ?3, 0, (SELECT COALESCE(MAX(position), 0) + 1 FROM subtasks WHERE task_id = ?2), ?4, ?4)
       RETURNING id, task_id, title, done, position`,
    )
    .bind(workspaceId, taskId, title, now)
    .first<SubtaskRow>();
  if (!row) throw new Error('Subtask insert returned no row');
  return toSubtask(row);
}

// Used when a task is created: the items keep the order they were sent in.
export async function insertSubtasks(db: D1Database, workspaceId: number, taskId: number, items: NewSubtask[], now: string): Promise<void> {
  if (items.length === 0) return;
  await db.batch(
    items.map((item, index) =>
      db
        .prepare('INSERT INTO subtasks (workspace_id, task_id, title, done, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(workspaceId, taskId, item.title, item.done ? 1 : 0, index + 1, now, now),
    ),
  );
}

export async function updateSubtask(db: D1Database, id: number, title: string, done: boolean, now: string): Promise<void> {
  await db.prepare('UPDATE subtasks SET title = ?, done = ?, updated_at = ? WHERE id = ?').bind(title, done ? 1 : 0, now, id).run();
}

export async function deleteSubtask(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM subtasks WHERE id = ?').bind(id).run();
}
