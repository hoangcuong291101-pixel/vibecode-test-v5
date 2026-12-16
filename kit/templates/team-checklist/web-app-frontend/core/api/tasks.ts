import { createTaskSchema, updateTaskSchema } from 'backend/contract';
import { addSubtaskSchema, updateSubtaskSchema } from 'backend/contract';
import { addCommentSchema, editCommentSchema } from 'backend/contract';
import { createStatusSchema, updateStatusSchema } from 'backend/contract';
import { createLabelSchema, updateLabelSchema } from 'backend/contract';
import { request, requestJson, toQuery } from './client';
import type { Comment, KanbanView, Label, LabelColor, MyTasksDue, Ok, Page, Subtask, Task, TaskDetail, TaskStatusFilter, WorkspaceStatus } from './types';
import type { CreateStatusInput, UpdateStatusInput } from 'backend/contract';

export type TaskListQuery = {
  q?: string;
  status?: TaskStatusFilter;
  assignee?: 'me' | 'none' | number;
  due?: 'overdue' | 'today' | 'week' | 'none';
  label?: number;
  sort?: 'due' | 'newest';
  page?: number;
};

// A new task uses its team's default status. Editing may send a status.
export type TaskInput = {
  title: string;
  description?: string;
  statusId?: number;
  dueDate?: string | null;
  assigneeId?: number | null;
  labelIds?: number[];
};

// Any member of the team may create a task, with its checklist (at most 50 subtasks).
export type TaskCreateInput = Omit<TaskInput, 'statusId'> & { subtasks?: { title: string; done?: boolean }[] };

export const listTasks = (workspaceId: number, query: TaskListQuery = {}) =>
  request<Page<Task>>('GET', `/tasks${toQuery(query)}`, undefined, { workspaceId });

export const getTask = (workspaceId: number, taskId: number) => request<TaskDetail>('GET', `/tasks/${taskId}`, undefined, { workspaceId });

export const createTask = (workspaceId: number, input: TaskCreateInput) => requestJson<TaskDetail>('POST', '/tasks', createTaskSchema, input, { workspaceId });

export const updateTask = (workspaceId: number, taskId: number, input: Partial<TaskInput>) =>
  requestJson<TaskDetail>('PATCH', `/tasks/${taskId}`, updateTaskSchema, input, { workspaceId });

export const deleteTask = (workspaceId: number, taskId: number) => request<Ok>('DELETE', `/tasks/${taskId}`, undefined, { workspaceId });

export const createSubtask = (workspaceId: number, taskId: number, title: string) =>
  requestJson<Subtask>('POST', `/tasks/${taskId}/subtasks`, addSubtaskSchema, { title }, { workspaceId });

export const updateSubtask = (workspaceId: number, subtaskId: number, input: { title?: string; done?: boolean }) =>
  requestJson<Subtask>('PATCH', `/subtasks/${subtaskId}`, updateSubtaskSchema, input, { workspaceId });

export const deleteSubtask = (workspaceId: number, subtaskId: number) => request<Ok>('DELETE', `/subtasks/${subtaskId}`, undefined, { workspaceId });

export const listComments = (workspaceId: number, taskId: number) =>
  request<{ items: Comment[] }>('GET', `/tasks/${taskId}/comments`, undefined, { workspaceId }).then((result) => result.items);

export const createComment = (workspaceId: number, taskId: number, input: { body: string; fileIds?: number[] }) =>
  requestJson<Comment>('POST', `/tasks/${taskId}/comments`, addCommentSchema, input, { workspaceId });

export const updateComment = (workspaceId: number, commentId: number, body: string) =>
  requestJson<Comment>('PATCH', `/comments/${commentId}`, editCommentSchema, { body }, { workspaceId });

export const deleteComment = (workspaceId: number, commentId: number) => request<Ok>('DELETE', `/comments/${commentId}`, undefined, { workspaceId });

export const listLabels = (workspaceId: number) =>
  request<{ items: Label[] }>('GET', '/labels', undefined, { workspaceId }).then((result) => result.items);

export const listStatuses = (workspaceId: number) =>
  request<{ items: WorkspaceStatus[] }>('GET', '/workspace/statuses', undefined, { workspaceId }).then(result => result.items);

export const createStatus = (workspaceId: number, input: CreateStatusInput) =>
  requestJson<WorkspaceStatus>('POST', '/workspace/statuses', createStatusSchema, input, { workspaceId });

export const updateStatus = (workspaceId: number, id: number, input: UpdateStatusInput) =>
  requestJson<WorkspaceStatus>('PATCH', `/workspace/statuses/${id}`, updateStatusSchema, input, { workspaceId });

export const deleteStatus = (workspaceId: number, id: number) =>
  request<Ok>('DELETE', `/workspace/statuses/${id}`, undefined, { workspaceId });

export const createLabel = (workspaceId: number, input: { name: string; color: LabelColor }) =>
  requestJson<Label>('POST', '/labels', createLabelSchema, input, { workspaceId });

export const updateLabel = (workspaceId: number, labelId: number, input: { name?: string; color?: LabelColor }) =>
  requestJson<Label>('PATCH', `/labels/${labelId}`, updateLabelSchema, input, { workspaceId });

export const deleteLabel = (workspaceId: number, labelId: number) => request<Ok>('DELETE', `/labels/${labelId}`, undefined, { workspaceId });

// Personal task routes (no X-Workspace-Id): tasks assigned to me across every team, and global search.
export type MyTasksQuery = { status?: TaskStatusFilter; team?: number; label?: number };

export const getMyOpenTaskCount = () =>
  request<{ total: number }>('GET', '/my-tasks?view=open-count').then(result => result.total);

export const getMyTasksDue = (query: MyTasksQuery = {}) => request<MyTasksDue>('GET', `/my-tasks${toQuery({ view: 'due', ...query })}`);

export const getMyKanban = (query: { team?: number; label?: number; column?: number; page?: number }) =>
  request<KanbanView>('GET', `/my-tasks${toQuery({ view: 'kanban', ...query })}`);

export const getMyTasksList = (query: MyTasksQuery & { page?: number } = {}) =>
  request<Page<Task>>('GET', `/my-tasks${toQuery({ view: 'list', ...query })}`);

export const searchTasks = (query: { q: string; status?: TaskStatusFilter; page?: number }) =>
  request<Page<Task>>('GET', `/search${toQuery(query)}`);
