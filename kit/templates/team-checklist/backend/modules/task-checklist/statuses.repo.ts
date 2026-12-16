import type { CreateStatusInput } from './statuses.schema';

export type StatusSummary = { id: number; name: string; color: string; isComplete: boolean };
export type WorkspaceStatus = StatusSummary & { isDefault: boolean; usage: number };
type Row = {
  id: number;
  name: string;
  color: string;
  is_complete: number;
  is_default: number;
  usage: number;
};

const SELECT = `SELECT s.*, (SELECT COUNT(*) FROM tasks t WHERE t.status_id = s.id) AS usage
  FROM workspace_statuses s WHERE s.workspace_id = ?`;

function toStatus(row: Row): WorkspaceStatus {
  return { id: row.id, name: row.name, color: row.color, isComplete: row.is_complete === 1, isDefault: row.is_default === 1, usage: row.usage };
}

export async function listStatuses(db: D1Database, workspaceId: number): Promise<WorkspaceStatus[]> {
  const { results } = await db.prepare(`${SELECT} ORDER BY id`).bind(workspaceId).all<Row>(); // sql-safe: static SQL fragment
  return results.map(toStatus);
}

export async function findStatus(db: D1Database, workspaceId: number, statusId: number): Promise<WorkspaceStatus | null> {
  const row = await db.prepare(`${SELECT} AND s.id = ?`).bind(workspaceId, statusId).first<Row>(); // sql-safe: static SQL fragment
  return row ? toStatus(row) : null;
}

export async function defaultStatus(db: D1Database, workspaceId: number): Promise<WorkspaceStatus | null> {
  const row = await db.prepare(`${SELECT} AND s.is_default = 1`).bind(workspaceId).first<Row>(); // sql-safe: static SQL fragment
  return row ? toStatus(row) : null;
}

export async function insertStatus(db: D1Database, workspaceId: number, input: CreateStatusInput, nameKey: string): Promise<number | null> {
  const row = await db.prepare(`INSERT INTO workspace_statuses (workspace_id, name, name_key, color)
    SELECT ?, ?, ?, ? WHERE (SELECT COUNT(*) FROM workspace_statuses WHERE workspace_id = ?) < 20 RETURNING id`)
    .bind(workspaceId, input.name, nameKey, input.color, workspaceId).first<{ id: number }>();
  return row?.id ?? null;
}

export async function updateStatus(db: D1Database, workspaceId: number, id: number, input: Partial<CreateStatusInput>, nameKey: string | null, makeDefault: boolean): Promise<void> {
  const edit = db.prepare(`UPDATE workspace_statuses SET name = COALESCE(?, name), name_key = COALESCE(?, name_key),
    color = COALESCE(?, color) WHERE workspace_id = ? AND id = ?`)
    .bind(input.name ?? null, nameKey, input.color ?? null, workspaceId, id);
  if (!makeDefault) {
    await edit.run();
    return;
  }
  await db.batch([
    db.prepare(`UPDATE workspace_statuses SET is_default = 0
      WHERE workspace_id = ? AND is_default = 1
        AND EXISTS (SELECT 1 FROM workspace_statuses WHERE workspace_id = ? AND id = ?)`).bind(workspaceId, workspaceId, id),
    db.prepare('UPDATE workspace_statuses SET is_default = 1 WHERE workspace_id = ? AND id = ?').bind(workspaceId, id),
    edit,
  ]);
}

export async function deleteUnusedStatus(db: D1Database, workspaceId: number, id: number): Promise<boolean> {
  const result = await db.prepare(`DELETE FROM workspace_statuses WHERE workspace_id = ? AND id = ? AND is_default = 0
    AND NOT EXISTS (SELECT 1 FROM tasks WHERE status_id = ?)`).bind(workspaceId, id, id).run();
  return result.meta.changes === 1;
}
