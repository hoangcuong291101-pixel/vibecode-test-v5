import type { Task } from '../../../core/api/types';
import type { TaskInput } from '../../../core/api/tasks';

// Form state of the task sheet (create and edit). Selects hold strings: "none" means no assignee.
export type TaskDraft = {
  title: string;
  description: string;
  statusId: number | undefined;
  assigneeId: string;
  dueDate: string;
  labelIds: number[];
};

export const EMPTY_DRAFT: TaskDraft = {
  title: '',
  description: '',
  statusId: undefined,
  assigneeId: 'none',
  dueDate: '',
  labelIds: [],
};

export function draftFromTask(task: Task): TaskDraft {
  return {
    title: task.title,
    description: task.description,
    statusId: task.taskStatus.id,
    assigneeId: task.assigneeId === null ? 'none' : String(task.assigneeId),
    dueDate: task.dueDate ?? '',
    labelIds: task.labels.map((label) => label.id),
  };
}

export function draftToInput(draft: TaskDraft): TaskInput {
  return {
    title: draft.title,
    description: draft.description,
    statusId: draft.statusId,
    dueDate: draft.dueDate || null,
    assigneeId: draft.assigneeId === 'none' ? null : Number(draft.assigneeId),
    labelIds: draft.labelIds,
  };
}

export function sameDraft(a: TaskDraft, b: TaskDraft): boolean {
  return (
    a.title === b.title &&
    a.description === b.description &&
    a.statusId === b.statusId &&
    a.assigneeId === b.assigneeId &&
    a.dueDate === b.dueDate &&
    sameLabels(a.labelIds, b.labelIds)
  );
}

function sameLabels(a: number[], b: number[]): boolean {
  const sorted = (ids: number[]) => [...ids].sort((first, second) => first - second).join(',');
  return sorted(a) === sorted(b);
}

// Only submit changed fields. In particular, a label or member from an older task
// may no longer be available to select in this workspace.
export function draftToUpdate(draft: TaskDraft, task: Task): Partial<TaskInput> {
  const before = draftFromTask(task);
  const next = draftToInput(draft);
  const changes: Partial<TaskInput> = {};
  if (draft.title !== before.title) changes.title = next.title;
  if (draft.description !== before.description) changes.description = next.description;
  if (draft.statusId !== before.statusId) changes.statusId = next.statusId;
  if (draft.dueDate !== before.dueDate) changes.dueDate = next.dueDate;
  if (draft.assigneeId !== before.assigneeId) changes.assigneeId = next.assigneeId;
  if (!sameLabels(draft.labelIds, before.labelIds)) changes.labelIds = next.labelIds;
  return changes;
}
