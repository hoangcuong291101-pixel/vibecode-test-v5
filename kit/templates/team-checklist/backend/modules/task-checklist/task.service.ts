// LAYER 3 · services: tasks of one workspace (list, detail, create, edit, delete).
import { normalise } from '../../core/utils/text';
import { BusinessError } from '../../core/errors';
import { addDays, todayInVietnam } from '../../core/utils/dates';
import * as statusRepository from './statuses.repo';
import * as statusService from './statuses.service';
import * as commentsRepository from './comments.repo';
import * as filesService from '../file-upload/index';
import * as subtasksRepository from './subtasks.repo';
import * as tasksRepository from './task.repo';
import * as workspacesRepository from '../team-workspace/index';
import type { Task, TaskFields, TaskFilter, TaskSort } from './task.repo';
import type { Subtask } from './subtasks.repo';
import type { Access } from '../team-workspace/index';
import { VISIBILITY } from '../../core/helpers/workspace-roles';
import { PAGE_SIZE, parseId, parsePage, parseSearchTerm } from '../../core/helpers/validation';
import type { Page } from '../../core/helpers/validation';
import { emitNotifications } from '../../core/hooks';
import { TASK_NOT_FOUND, loadVisibleTask, notifyTaskParticipants, requirePermission } from './task-access.service';
import { parseOptionalId } from './search.schema';
import { NO_DEFAULT_STATUS } from './statuses.schema';
import { INVALID_TASK_ASSIGNEE, INVALID_TASK_LABEL, type CreateTaskInput, type UpdateTaskInput } from './tasks.schema';

// Anyone who sees a task may edit and delete it (SPEC "Quyết định vòng 4"), so permissions are always true.
export type TaskDetail = Task & { subtasks: Subtask[]; permissions: { edit: boolean; delete: boolean } };

export type TaskListQuery = {
  q?: string;
  status?: string;
  assignee?: string;
  due?: string;
  label?: string;
  sort?: string;
  page?: string;
};

// Query values that are not recognised mean "no filter" (task-assign §2).
function buildTeamFilter(access: Access, query: TaskListQuery): TaskFilter {
  const today = todayInVietnam();
  const filter: TaskFilter = {
    workspaceId: access.workspaceId,
    searchTerm: parseSearchTerm(query.q),
    statusId: parseOptionalId(query.status),
  };
  if (query.assignee === 'none') filter.assignee = 'none';
  else if (query.assignee === 'me') filter.assignee = access.userId;
  else filter.assignee = parseOptionalId(query.assignee);
  if (query.due === 'overdue' || query.due === 'today' || query.due === 'week' || query.due === 'none') {
    filter.due = { kind: query.due, today, weekEnd: addDays(today, 6) };
  }
  filter.label = parseOptionalId(query.label);
  return filter;
}

export async function listTasks(access: Access, query: TaskListQuery): Promise<Page<Task>> {
  requirePermission(access, 'team.view');
  const filter = buildTeamFilter(access, query);
  const sort: TaskSort = query.sort === 'newest' ? query.sort : 'due';
  const page = parsePage(query.page);
  const [items, total] = await Promise.all([
    tasksRepository.listTasks(access.db, filter, sort, PAGE_SIZE, (page - 1) * PAGE_SIZE),
    tasksRepository.countTasks(access.db, filter),
  ]);
  return { items, total, page, pageSize: PAGE_SIZE };
}

async function detailOf(access: Access, task: Task): Promise<TaskDetail> {
  return {
    ...task,
    subtasks: await subtasksRepository.listSubtasks(access.db, task.id),
    permissions: { edit: true, delete: true },
  };
}

export async function getTask(access: Access, rawId: string): Promise<TaskDetail> {
  return detailOf(access, await loadVisibleTask(access, parseId(rawId, TASK_NOT_FOUND)));
}

async function checkAssignee(access: Access, id: number | null): Promise<number | null> {
  if (id !== null && (await workspacesRepository.findMembership(access.db, access.workspaceId, id)) === null) {
    throw new BusinessError(400, INVALID_TASK_ASSIGNEE);
  }
  return id;
}

async function checkLabelIds(access: Access, ids: number[]): Promise<number[]> {
  if ((await tasksRepository.countLabelsInWorkspace(access.db, access.workspaceId, ids)) !== ids.length) {
    throw new BusinessError(400, INVALID_TASK_LABEL);
  }
  return ids;
}

// The validated fields present in the body override the base; completedAt follows the status.
async function mergeFields(access: Access, input: UpdateTaskInput, base: TaskFields, now: string): Promise<TaskFields> {
  const title = input.title ?? base.title;
  const description = input.description ?? base.description;
  const taskStatus = input.statusId !== undefined ? await statusService.taskStatus(access, input.statusId)
    : base.taskStatus;
  return {
    title,
    description,
    taskStatus,
    dueDate: input.dueDate === undefined ? base.dueDate : input.dueDate,
    assigneeId: input.assigneeId === undefined ? base.assigneeId : await checkAssignee(access, input.assigneeId),
    searchText: normalise(title + ' ' + description),
    completedAt: taskStatus.isComplete ? (base.completedAt ?? now) : null,
    now,
  };
}

const EMPTY_TASK: Omit<TaskFields, 'taskStatus'> = {
  title: '', description: '', dueDate: null, assigneeId: null,
  searchText: '', completedAt: null, now: '',
};

// After a write the caller may no longer see the task (a member who gives it to someone else): read it without the visibility filter.
async function reload(access: Access, id: number): Promise<TaskDetail> {
  const task = await tasksRepository.findTask(access.db, { workspaceId: access.workspaceId }, id);
  if (!task) throw new BusinessError(404, TASK_NOT_FOUND);
  return detailOf(access, task);
}

// Any member can create a task. The workspace selects its initial status.
// A task created without assigneeId goes to the creator when they are a plain member, otherwise they could not see it again.
export async function createTask(access: Access, input: CreateTaskInput): Promise<TaskDetail> {
  const now = new Date().toISOString();
  const assigneeId = input.assigneeId === undefined && VISIBILITY[access.role] === 'assigned' ? access.userId : input.assigneeId;
  const taskStatus = await statusRepository.defaultStatus(access.db, access.workspaceId);
  if (!taskStatus) throw new BusinessError(409, NO_DEFAULT_STATUS);
  const fields = await mergeFields(access, { ...input, assigneeId }, {
    ...EMPTY_TASK, taskStatus,
  }, now);
  const labelIds = input.labelIds === undefined ? [] : await checkLabelIds(access, input.labelIds);
  const subtasks = input.subtasks ?? [];
  const id = await tasksRepository.insertTask(access.db, access.workspaceId, access.userId, fields, labelIds);
  await subtasksRepository.insertSubtasks(access.db, access.workspaceId, id, subtasks, now);
  if (fields.assigneeId !== null) await notifyAssigned(access, id, fields.assigneeId);
  return reload(access, id);
}

export async function updateTask(access: Access, rawId: string, parse: () => UpdateTaskInput): Promise<TaskDetail> {
  const current = await loadVisibleTask(access, parseId(rawId, TASK_NOT_FOUND));
  const input = parse();
  const now = new Date().toISOString();
  const fields = await mergeFields(access, input, toFields(current, now), now);
  const labelIds = input.labelIds === undefined ? undefined : await checkLabelIds(access, input.labelIds);
  await tasksRepository.updateTask(access.db, current.id, fields, labelIds);
  if (fields.assigneeId !== null && fields.assigneeId !== current.assigneeId) await notifyAssigned(access, current.id, fields.assigneeId);
  if (fields.taskStatus.id !== current.taskStatus.id) {
    await notifyTaskParticipants(access.db, { id: current.id, workspaceId: current.workspaceId, assigneeId: fields.assigneeId }, access.userId, 'status_changed');
  }
  return reload(access, current.id);
}

function toFields(task: Task, now: string): TaskFields {
  return {
    title: task.title,
    description: task.description,
    taskStatus: task.taskStatus,
    dueDate: task.dueDate,
    assigneeId: task.assigneeId,
    searchText: '',
    completedAt: task.completedAt,
    now,
  };
}

function notifyAssigned(access: Access, taskId: number, assigneeId: number): Promise<void> {
  return emitNotifications(access.db, [
    { recipientId: assigneeId, actorId: access.userId, type: 'assigned', workspaceId: access.workspaceId, taskId },
  ]);
}

export async function deleteTask(access: Access, rawId: string): Promise<void> {
  const task = await loadVisibleTask(access, parseId(rawId, TASK_NOT_FOUND));
  // Comment pictures: rows are removed with the task, the R2 objects right after.
  const commentIds = await commentsRepository.listCommentIds(access.db, task.id);
  const files = await filesService.listFilesByOwnerIds(access.db, 'comment', commentIds);
  await tasksRepository.deleteTask(access.db, task.id);
  await filesService.removeFiles(access.db, access.files, files);
}
