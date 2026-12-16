// LAYER 4 · repositories: comments. The service checks the parent task is visible before calling these.
import { avatarUrl } from '../auth/index';
import type { UserRef } from '../auth/index';

export type Comment = {
  id: number;
  body: string;
  author: UserRef;
  authorLeft: boolean;
  isMine: boolean;
  edited: boolean;
  createdAt: string;
  updatedAt: string;
};

export type CommentRecord = { id: number; taskId: number; authorId: number };

type CommentRow = {
  id: number;
  body: string;
  author_id: number;
  display_name: string;
  author_av: number | null;
  author_left: number;
  created_at: string;
  updated_at: string;
};

const SELECT = `SELECT c.id, c.body, c.author_id, u.display_name, u.avatar_file_id AS author_av, c.created_at, c.updated_at,
  NOT EXISTS (SELECT 1 FROM workspace_members m WHERE m.workspace_id = c.workspace_id AND m.user_id = c.author_id) AS author_left
  FROM comments c JOIN users u ON u.id = c.author_id`;

const toComment = (row: CommentRow, callerId: number): Comment => ({
  id: row.id,
  body: row.body,
  author: { id: row.author_id, displayName: row.display_name, avatarUrl: avatarUrl(row.author_id, row.author_av) },
  authorLeft: row.author_left === 1,
  isMine: row.author_id === callerId,
  edited: row.updated_at !== row.created_at,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
});

export async function listComments(db: D1Database, taskId: number, callerId: number): Promise<Comment[]> {
  const { results } = await db
    .prepare(`${SELECT} WHERE c.task_id = ? ORDER BY c.created_at, c.id LIMIT 500`) // sql-safe: static SQL fragment
    .bind(taskId)
    .all<CommentRow>();
  return results.map((row) => toComment(row, callerId));
}

export async function findCommentById(db: D1Database, id: number, callerId: number): Promise<Comment | null> {
  const row = await db.prepare(`${SELECT} WHERE c.id = ?`).bind(id).first<CommentRow>(); // sql-safe: static SQL fragment
  return row ? toComment(row, callerId) : null;
}

export async function findCommentRecord(db: D1Database, workspaceId: number, id: number): Promise<CommentRecord | null> {
  const row = await db
    .prepare('SELECT id, task_id, author_id FROM comments WHERE id = ? AND workspace_id = ?')
    .bind(id, workspaceId)
    .first<{ id: number; task_id: number; author_id: number }>();
  return row ? { id: row.id, taskId: row.task_id, authorId: row.author_id } : null;
}

export async function countComments(db: D1Database, taskId: number): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS total FROM comments WHERE task_id = ?').bind(taskId).first<{ total: number }>();
  return row?.total ?? 0;
}

export async function insertComment(
  db: D1Database,
  input: { workspaceId: number; taskId: number; authorId: number; body: string; now: string },
): Promise<number> {
  const result = await db
    .prepare('INSERT INTO comments (workspace_id, task_id, author_id, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(input.workspaceId, input.taskId, input.authorId, input.body, input.now, input.now)
    .run();
  return result.meta.last_row_id;
}

export async function updateCommentBody(db: D1Database, id: number, body: string, now: string): Promise<void> {
  await db.prepare('UPDATE comments SET body = ?, updated_at = ? WHERE id = ?').bind(body, now, id).run();
}

export async function listCommentIds(db: D1Database, taskId: number): Promise<number[]> {
  const { results } = await db.prepare('SELECT id FROM comments WHERE task_id = ?').bind(taskId).all<{ id: number }>();
  return results.map((row) => row.id);
}

export async function deleteComment(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM comments WHERE id = ?').bind(id).run();
}
