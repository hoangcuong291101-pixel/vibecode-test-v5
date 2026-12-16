// LAYER 4 · repositories: tasks. Every read goes through buildWhere, so visibility (a member sees only the tasks
// assigned to them) is applied in SQL and never forgotten by a caller.
import { FULL_VIEW_ROLES_SQL } from '../../core/helpers/workspace-roles';
import { avatarUrl } from '../auth/index';
import type { UserRef } from '../auth/index';
import type { StatusSummary } from './statuses.repo';

export type Binding = string | number | null;

export type LabelChip = { id: number; name: string; color: string };

export type Task = {
  id: number;
  workspaceId: number;
  workspace: { id: number; name: string; color: string };
  title: string;
  description: string;
  statusId: number;
  taskStatus: StatusSummary;
  dueDate: string | null;
  assigneeId: number | null;
  assignee: UserRef | null;
  createdBy: UserRef;
  labels: LabelChip[];
  subtaskCount: { done: number; total: number };
  commentCount: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type TaskRow = {
  id: number;
  workspace_id: number;
  workspace_name: string;
  workspace_color: string;
  title: string;
  description: string;
  status_id: number;
  status_name: string;
  status_color: string;
  is_complete: number;
  due_date: string | null;
  assignee_id: number | null;
  assignee_name: string | null;
  assignee_av: number | null;
  created_by: number;
  creator_name: string;
  creator_av: number | null;
  subtask_total: number;
  subtask_done: number;
  comment_count: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};



const SELECT = `
  SELECT t.id, t.workspace_id, w.name AS workspace_name, w.color AS workspace_color, t.title, t.description,
    s.id AS status_id, s.name AS status_name, s.color AS status_color, s.is_complete, t.due_date, t.assignee_id, a.display_name AS assignee_name, a.avatar_file_id AS assignee_av,
    t.created_by, c.display_name AS creator_name, c.avatar_file_id AS creator_av,
    (SELECT COUNT(*) FROM subtasks st WHERE st.task_id = t.id) AS subtask_total,
    (SELECT COUNT(*) FROM subtasks st WHERE st.task_id = t.id AND st.done = 1) AS subtask_done,
    (SELECT COUNT(*) FROM comments cm WHERE cm.task_id = t.id) AS comment_count,
    t.completed_at, t.created_at, t.updated_at
  FROM tasks t
  JOIN workspaces w ON w.id = t.workspace_id
  JOIN workspace_statuses s ON s.id = t.status_id
  JOIN users c ON c.id = t.created_by
  LEFT JOIN users a ON a.id = t.assignee_id`;

function toTask(row: TaskRow, labels: LabelChip[]): Task {
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    workspace: { id: row.workspace_id, name: row.workspace_name, color: row.workspace_color },
    title: row.title,
    description: row.description,
    statusId: row.status_id,
    taskStatus: { id: row.status_id, name: row.status_name, color: row.status_color, isComplete: row.is_complete === 1 },
    dueDate: row.due_date,
    assigneeId: row.assignee_id,
    assignee:
      row.assignee_id === null
        ? null
        : { id: row.assignee_id, displayName: row.assignee_name ?? '', avatarUrl: avatarUrl(row.assignee_id, row.assignee_av) },
    createdBy: { id: row.created_by, displayName: row.creator_name, avatarUrl: avatarUrl(row.created_by, row.creator_av) },
    labels,
    subtaskCount: { done: row.subtask_done, total: row.subtask_total },
    commentCount: row.comment_count,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export type TaskFilter = {
  workspaceId?: number; // one workspace
  memberOf?: number; // only workspaces this user belongs to (personal screens)
  visibleTo?: number; // apply the per-workspace visibility of this user
  assignedTo?: number; // assignee_id = this user
  searchTerm?: string | null; // normalised text that search_text must contain
  statusId?: number;
  openOnly?: boolean;
  assignee?: number | 'none';
  due?: { kind: 'overdue' | 'today' | 'week' | 'none'; today: string; weekEnd: string };
  label?: number;
};

export type TaskSort = 'due' | 'newest';

const ORDER: Record<TaskSort, string> = {
  due: 't.due_date IS NULL, t.due_date, t.id DESC',
  newest: 't.created_at DESC, t.id DESC',
};

// SQL that says "this task is visible to user ?" (needs t in scope). Two bindings: userId, userId.
export const VISIBLE_TO_SQL = `(t.assignee_id = ? OR EXISTS (SELECT 1 FROM workspace_members vm
  WHERE vm.workspace_id = t.workspace_id AND vm.user_id = ? AND vm.role IN (${FULL_VIEW_ROLES_SQL})))`;

function buildWhere(filter: TaskFilter): { sql: string; binds: Binding[] } {
  const parts: string[] = [];
  const binds: Binding[] = [];
  const add = (sql: string, ...values: Binding[]) => {
    parts.push(sql);
    binds.push(...values);
  };
  if (filter.workspaceId !== undefined) add('t.workspace_id = ?', filter.workspaceId);
  if (filter.memberOf !== undefined) add('t.workspace_id IN (SELECT workspace_id FROM workspace_members WHERE user_id = ?)', filter.memberOf);
  if (filter.visibleTo !== undefined) add(VISIBLE_TO_SQL, filter.visibleTo, filter.visibleTo);
  if (filter.assignedTo !== undefined) add('t.assignee_id = ?', filter.assignedTo);
  if (filter.searchTerm) add('instr(t.search_text, ?) > 0', filter.searchTerm);
  if (filter.openOnly) add('s.is_complete = 0');
  if (filter.statusId !== undefined) add('t.status_id = ?', filter.statusId);
  if (filter.assignee === 'none') add('t.assignee_id IS NULL');
  else if (filter.assignee !== undefined) add('t.assignee_id = ?', filter.assignee);
  if (filter.due) addDue(filter.due, add);
  if (filter.label !== undefined) add('EXISTS (SELECT 1 FROM task_labels tl WHERE tl.task_id = t.id AND tl.label_id = ?)', filter.label);
  return { sql: parts.length === 0 ? '1 = 1' : parts.join(' AND '), binds };
}

function addDue(due: NonNullable<TaskFilter['due']>, add: (sql: string, ...values: Binding[]) => void): void {
  if (due.kind === 'overdue') add("t.due_date < ? AND s.is_complete = 0", due.today);
  else if (due.kind === 'today') add('t.due_date = ?', due.today);
  else if (due.kind === 'week') add('t.due_date BETWEEN ? AND ?', due.today, due.weekEnd);
  else add('t.due_date IS NULL');
}

async function attachLabels(db: D1Database, rows: TaskRow[]): Promise<Task[]> {
  const byTask = new Map<number, LabelChip[]>();
  if (rows.length > 0) {
    const marks = rows.map(() => '?').join(', ');
    const { results } = await db
      .prepare(
        `SELECT tl.task_id, l.id, l.name, l.color FROM task_labels tl JOIN labels l ON l.id = tl.label_id
         WHERE tl.task_id IN (${marks}) ORDER BY l.name COLLATE NOCASE, l.id`,
      )
      .bind(...rows.map((row) => row.id))
      .all<{ task_id: number; id: number; name: string; color: string }>();
    for (const row of results) {
      const list = byTask.get(row.task_id) ?? [];
      list.push({ id: row.id, name: row.name, color: row.color });
      byTask.set(row.task_id, list);
    }
  }
  return rows.map((row) => toTask(row, byTask.get(row.id) ?? []));
}

export async function listTasks(
  db: D1Database,
  filter: TaskFilter,
  sort: TaskSort,
  limit: number,
  offset: number,
): Promise<Task[]> {
  const { sql, binds } = buildWhere(filter);
  const { results } = await db
    .prepare(`${SELECT} WHERE ${sql} ORDER BY ${ORDER[sort]} LIMIT ? OFFSET ?`) // sql-safe: static SQL fragment
    .bind(...binds, limit, offset)
    .all<TaskRow>();
  return attachLabels(db, results);
}

export async function countTasks(db: D1Database, filter: TaskFilter): Promise<number> {
  const { sql, binds } = buildWhere(filter);
  const row = await db.prepare(`SELECT COUNT(*) AS total FROM tasks t JOIN workspace_statuses s ON s.id = t.status_id WHERE ${sql}`).bind(...binds).first<{ total: number }>(); // sql-safe: static SQL fragment
  return row?.total ?? 0;
}

// Light rows of every matching task in due order: "Việc của tôi" groups them in code and loads full rows for the kept ids.
export type TaskBrief = { id: number; dueDate: string | null; isComplete: boolean };

export async function listTaskBriefs(db: D1Database, filter: TaskFilter): Promise<TaskBrief[]> {
  const { sql, binds } = buildWhere(filter);
  const { results } = await db
    .prepare(`SELECT t.id, t.due_date, s.is_complete FROM tasks t JOIN workspace_statuses s ON s.id = t.status_id WHERE ${sql} ORDER BY ${ORDER.due}`) // sql-safe: static SQL fragment
    .bind(...binds)
    .all<{ id: number; due_date: string | null; is_complete: number }>();
  return results.map((row) => ({ id: row.id, dueDate: row.due_date, isComplete: row.is_complete === 1 }));
}

// Keeps the order of `ids`; the filter keeps visibility in force.
export async function listTasksByIds(db: D1Database, filter: TaskFilter, ids: number[]): Promise<Task[]> {
  if (ids.length === 0) return [];
  const { sql, binds } = buildWhere(filter);
  const marks = ids.map(() => '?').join(', ');
  const { results } = await db
    .prepare(`${SELECT} WHERE ${sql} AND t.id IN (${marks})`) // sql-safe: static SQL fragment
    .bind(...binds, ...ids)
    .all<TaskRow>();
  const tasks = await attachLabels(db, results);
  const position = new Map(ids.map((id, index) => [id, index]));
  return tasks.sort((a, b) => (position.get(a.id) ?? 0) - (position.get(b.id) ?? 0));
}

export async function findTask(db: D1Database, filter: TaskFilter, id: number): Promise<Task | null> {
  const { sql, binds } = buildWhere(filter);
  const row = await db.prepare(`${SELECT} WHERE ${sql} AND t.id = ?`).bind(...binds, id).first<TaskRow>(); // sql-safe: static SQL fragment
  if (!row) return null;
  const [task] = await attachLabels(db, [row]);
  return task;
}

export type TaskFields = {
  title: string;
  description: string;
  taskStatus: StatusSummary;
  dueDate: string | null;
  assigneeId: number | null;
  searchText: string;
  completedAt: string | null;
  now: string;
};

function labelStatements(db: D1Database, taskId: number, labelIds: number[]): D1PreparedStatement[] {
  return labelIds.map((labelId) =>
    db.prepare('INSERT INTO task_labels (task_id, label_id) VALUES (?, ?)').bind(taskId, labelId),
  );
}

export async function insertTask(
  db: D1Database,
  workspaceId: number,
  createdBy: number,
  fields: TaskFields,
  labelIds: number[],
): Promise<number> {
  const result = await db
    .prepare(
      `INSERT INTO tasks (workspace_id, title, description, search_text, status_id, due_date,
         assignee_id, created_by, completed_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      workspaceId, fields.title, fields.description, fields.searchText, fields.taskStatus.id, fields.dueDate, fields.assigneeId, createdBy, fields.completedAt, fields.now, fields.now,
    )
    .run();
  const taskId = result.meta.last_row_id;
  if (labelIds.length > 0) await db.batch(labelStatements(db, taskId, labelIds));
  return taskId;
}

// labelIds: undefined keeps the labels; an array replaces the whole set.
export async function updateTask(db: D1Database, id: number, fields: TaskFields, labelIds: number[] | undefined): Promise<void> {
  const statements = [
    db
      .prepare(
        `UPDATE tasks SET title = ?, description = ?, search_text = ?, status_id = ?, due_date = ?,
           assignee_id = ?, completed_at = ?, updated_at = ? WHERE id = ?`,
      )
      .bind(
        fields.title, fields.description, fields.searchText, fields.taskStatus.id,
        fields.dueDate, fields.assigneeId, fields.completedAt, fields.now, id,
      ),
  ];
  if (labelIds !== undefined) {
    statements.push(db.prepare('DELETE FROM task_labels WHERE task_id = ?').bind(id), ...labelStatements(db, id, labelIds));
  }
  await db.batch(statements);
}

export async function deleteTask(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM tasks WHERE id = ?').bind(id).run();
}

export async function countLabelsInWorkspace(db: D1Database, workspaceId: number, labelIds: number[]): Promise<number> {
  if (labelIds.length === 0) return 0;
  const marks = labelIds.map(() => '?').join(', ');
  const row = await db
    .prepare(`SELECT COUNT(*) AS total FROM labels WHERE workspace_id = ? AND id IN (${marks})`) // sql-safe: static SQL fragment
    .bind(workspaceId, ...labelIds)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

export async function listTaskLabelIds(db: D1Database, taskId: number): Promise<number[]> {
  const { results } = await db.prepare('SELECT label_id FROM task_labels WHERE task_id = ?').bind(taskId).all<{ label_id: number }>();
  return results.map((row) => row.label_id);
}

export async function findFirstWorkspaceId(db: D1Database, userId: number): Promise<number | undefined> {
  const row = await db
    .prepare('SELECT workspace_id FROM workspace_members WHERE user_id = ? ORDER BY workspace_id ASC LIMIT 1')
    .bind(userId)
    .first<{ workspace_id: number }>();
  return row?.workspace_id;
}

// People who took part in the task: creator, assignee and everyone who commented (notification recipients).
export async function listTaskParticipants(db: D1Database, taskId: number): Promise<number[]> {
  const { results } = await db
    .prepare(
      `SELECT created_by AS user_id FROM tasks WHERE id = ?1
       UNION SELECT assignee_id FROM tasks WHERE id = ?1 AND assignee_id IS NOT NULL
       UNION SELECT author_id FROM comments WHERE task_id = ?1`,
    )
    .bind(taskId)
    .all<{ user_id: number }>();
  return results.map((row) => row.user_id);
}
