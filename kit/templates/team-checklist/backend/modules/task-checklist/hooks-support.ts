import { BusinessError } from '../../core/errors';
import { FULL_VIEW_ROLES_SQL } from '../../core/helpers/workspace-roles';
import type { MemberStats, WorkspaceStats } from '../../core/hooks';
import type { ObjectStorage } from '../../core/lib/storage';
import { todayInVietnam } from '../../core/utils/dates';
import { findMembership } from '../team-workspace/index';
import * as commentsRepository from './comments.repo';
import { TASK_NOT_FOUND, loadVisibleTask } from './task-access.service';
import { VISIBLE_TO_SQL } from './task.repo';

export async function canReadCommentFile(
  db: D1Database,
  bucket: ObjectStorage,
  userId: number,
  workspaceId: number,
  commentId: number,
): Promise<boolean> {
  const role = await findMembership(db, workspaceId, userId);
  if (role === null) return false;
  const record = await commentsRepository.findCommentRecord(db, workspaceId, commentId);
  if (!record) return false;
  try {
    await loadVisibleTask({ db, files: bucket, userId, workspaceId, role }, record.taskId);
    return true;
  } catch (error) {
    if (error instanceof BusinessError && error.message === TASK_NOT_FOUND) return false;
    throw error;
  }
}

export async function unassignUserInWorkspace(
  db: D1Database,
  workspaceId: number,
  userId: number,
  now: string,
): Promise<void> {
  await db
    .prepare(
      `UPDATE tasks SET assignee_id = NULL, updated_at = ?
       WHERE workspace_id = ? AND assignee_id = ?
         AND status_id IN (SELECT id FROM workspace_statuses WHERE workspace_id = ? AND is_complete = 0)`,
    )
    .bind(now, workspaceId, userId, workspaceId)
    .run();
}

export async function getWorkspaceStatsForUser(
  db: D1Database,
  userId: number,
  workspaceIds: number[],
): Promise<Map<number, WorkspaceStats>> {
  const map = new Map<number, WorkspaceStats>();
  if (workspaceIds.length === 0) return map;
  const marks = workspaceIds.map(() => '?').join(', ');
  const { results } = await db
    .prepare(
      `SELECT w.id,
        (SELECT COUNT(*) FROM tasks t JOIN workspace_statuses s ON s.id = t.status_id WHERE t.workspace_id = w.id AND s.is_complete = 0
           AND (m.role IN (${FULL_VIEW_ROLES_SQL}) OR t.assignee_id = m.user_id)) AS open_task_count,
        (SELECT COUNT(*) FROM tasks t JOIN workspace_statuses s ON s.id = t.status_id WHERE t.workspace_id = w.id AND s.is_complete = 0 AND t.due_date < ?
           AND (m.role IN (${FULL_VIEW_ROLES_SQL}) OR t.assignee_id = m.user_id)) AS overdue_count,
        (SELECT COUNT(*) FROM tasks t JOIN workspace_statuses s ON s.id = t.status_id WHERE t.workspace_id = w.id AND s.is_complete = 0 AND t.assignee_id IS NULL
           AND m.role IN (${FULL_VIEW_ROLES_SQL})) AS unassigned_count
       FROM workspaces w
       JOIN workspace_members m ON m.workspace_id = w.id AND m.user_id = ?
       WHERE w.id IN (${marks})`,
    )
    .bind(todayInVietnam(), userId, ...workspaceIds)
    .all<{ id: number; open_task_count: number; overdue_count: number; unassigned_count: number }>();
  for (const row of results) {
    map.set(row.id, {
      openTaskCount: row.open_task_count,
      overdueCount: row.overdue_count,
      unassignedCount: row.unassigned_count,
    });
  }
  return map;
}

export async function getMemberStatsInWorkspace(
  db: D1Database,
  workspaceId: number,
  userIds: number[],
): Promise<Map<number, MemberStats>> {
  const map = new Map<number, MemberStats>();
  if (userIds.length === 0) return map;
  const marks = userIds.map(() => '?').join(', ');
  const { results } = await db
    .prepare(
      `SELECT m.user_id,
        (SELECT COUNT(*) FROM tasks t JOIN workspace_statuses s ON s.id = t.status_id WHERE t.workspace_id = m.workspace_id AND t.assignee_id = m.user_id AND s.is_complete = 0) AS open_count,
        (SELECT COUNT(*) FROM tasks t JOIN workspace_statuses s ON s.id = t.status_id WHERE t.workspace_id = m.workspace_id AND t.assignee_id = m.user_id AND s.is_complete = 0 AND t.due_date < ?) AS overdue_count
       FROM workspace_members m
       WHERE m.workspace_id = ? AND m.user_id IN (${marks})`,
    )
    .bind(todayInVietnam(), workspaceId, ...userIds)
    .all<{ user_id: number; open_count: number; overdue_count: number }>();
  for (const row of results) {
    map.set(row.user_id, { openTaskCount: row.open_count, overdueCount: row.overdue_count });
  }
  return map;
}

export async function listVisibleTaskTitles(
  db: D1Database,
  userId: number,
  taskIds: number[],
): Promise<Map<number, string>> {
  const map = new Map<number, string>();
  if (taskIds.length === 0) return map;
  const marks = taskIds.map((_, idx) => `?${idx + 2}`).join(', ');
  const { results } = await db
    .prepare(`SELECT t.id, t.title FROM tasks t WHERE t.id IN (${marks}) AND ${VISIBLE_TO_SQL.replaceAll('?', '?1')}`)
    .bind(userId, ...taskIds)
    .all<{ id: number; title: string }>();
  for (const row of results) {
    map.set(row.id, row.title);
  }
  return map;
}
