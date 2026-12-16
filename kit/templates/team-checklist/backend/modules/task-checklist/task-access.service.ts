// LAYER 3 · services: which tasks the caller may see inside the current workspace.
import { BusinessError } from '../../core/errors';
import * as tasksRepository from './task.repo';
import type { Task, TaskFilter } from './task.repo';
import { listRolesOf, type Access } from '../team-workspace/index';
import { can, VISIBILITY, type Permission } from '../../core/helpers/workspace-roles';
import { emitNotifications } from '../../core/hooks';

export const TASK_NOT_FOUND = 'Không tìm thấy việc này.';
const FORBIDDEN = 'Bạn không có quyền làm việc này.';

export function requirePermission(access: Access, permission: Permission): void {
  if (!can(access.role, permission)) throw new BusinessError(403, FORBIDDEN);
}

export async function notifyTaskParticipants(
  db: D1Database,
  task: Pick<Task, 'id' | 'workspaceId' | 'assigneeId'>,
  actorId: number,
  type: 'commented' | 'status_changed',
): Promise<void> {
  const candidates = (await tasksRepository.listTaskParticipants(db, task.id)).filter((id) => id !== actorId);
  const roles = await listRolesOf(db, task.workspaceId, candidates);
  const allowed = roles.filter(({ userId, role }) => VISIBILITY[role] === 'all' || task.assigneeId === userId);
  await emitNotifications(
    db,
    allowed.map(({ userId }) => ({ recipientId: userId, actorId, type, workspaceId: task.workspaceId, taskId: task.id })),
  );
}

// A role with "assigned" visibility sees only the tasks assigned to the caller.
export function visibleFilter(access: Access): TaskFilter {
  const base: TaskFilter = { workspaceId: access.workspaceId };
  return VISIBILITY[access.role] === 'assigned' ? { ...base, assignedTo: access.userId } : base;
}

// A task outside the caller's visibility is 404 (never 403), also for its subtasks and comments.
export async function loadVisibleTask(access: Access, id: number): Promise<Task> {
  const task = await tasksRepository.findTask(access.db, visibleFilter(access), id);
  if (!task) throw new BusinessError(404, TASK_NOT_FOUND);
  return task;
}

// Used by labels: null when the role sees everything.
export function assignedOnly(access: Access): number | null {
  return VISIBILITY[access.role] === 'assigned' ? access.userId : null;
}
