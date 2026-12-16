import { describe, expect, it } from 'vitest';
import type { Task } from '../../../core/api/types';
import {
  draftFromTask,
  draftToInput,
  draftToUpdate,
  EMPTY_DRAFT,
  sameDraft,
} from '../components/task-draft';

const BASE_TASK: Task = {
  id: 10,
  workspaceId: 2,
  workspace: { id: 2, name: 'Nhóm thử', color: 'blue' },
  title: 'Kiểm thử',
  description: 'Chi tiết',
  statusId: 3,
  taskStatus: { id: 3, name: 'Đang làm', color: 'blue', isComplete: false },
  dueDate: '2026-12-20',
  assigneeId: 7,
  assignee: { id: 7, displayName: 'An', avatarUrl: null },
  createdBy: { id: 1, displayName: 'Chủ nhóm', avatarUrl: null },
  labels: [
    { id: 1, name: 'Gấp', color: 'red' },
    { id: 2, name: 'BE', color: 'teal' },
  ],
  subtaskCount: { done: 0, total: 0 },
  commentCount: 0,
  completedAt: null,
  createdAt: '2026-12-01T00:00:00.000Z',
  updatedAt: '2026-12-01T00:00:00.000Z',
};

describe('task draft helpers', () => {
  it('defines empty draft defaults', () => {
    expect(EMPTY_DRAFT).toEqual({
      title: '',
      description: '',
      statusId: undefined,
      assigneeId: 'none',
      dueDate: '',
      labelIds: [],
    });
  });

  it('converts between Task and TaskDraft including null fields', () => {
    expect(draftFromTask(BASE_TASK)).toEqual({
      title: 'Kiểm thử',
      description: 'Chi tiết',
      statusId: 3,
      assigneeId: '7',
      dueDate: '2026-12-20',
      labelIds: [1, 2],
    });

    const unassigned: Task = { ...BASE_TASK, assigneeId: null, assignee: null, dueDate: null, labels: [] };
    expect(draftFromTask(unassigned)).toEqual({
      title: 'Kiểm thử',
      description: 'Chi tiết',
      statusId: 3,
      assigneeId: 'none',
      dueDate: '',
      labelIds: [],
    });

    expect(draftToInput(EMPTY_DRAFT)).toEqual({
      title: '',
      description: '',
      statusId: undefined,
      dueDate: null,
      assigneeId: null,
      labelIds: [],
    });

    expect(draftToInput(draftFromTask(BASE_TASK))).toEqual({
      title: 'Kiểm thử',
      description: 'Chi tiết',
      statusId: 3,
      dueDate: '2026-12-20',
      assigneeId: 7,
      labelIds: [1, 2],
    });
  });

  it('sameDraft compares fields and ignores labelIds order', () => {
    const a = draftFromTask(BASE_TASK);
    const b = { ...a, labelIds: [2, 1] };
    expect(sameDraft(a, b)).toBe(true);
    expect(sameDraft(a, { ...a, title: 'Khác' })).toBe(false);
    expect(sameDraft(a, { ...a, labelIds: [1] })).toBe(false);
  });

  it('draftToUpdate returns only changed fields', () => {
    const clean = { ...draftFromTask(BASE_TASK), labelIds: [2, 1] };
    expect(draftToUpdate(clean, BASE_TASK)).toEqual({});

    const edited = {
      ...clean,
      title: 'Mới',
      assigneeId: 'none',
      dueDate: '',
      labelIds: [1],
    };
    expect(draftToUpdate(edited, BASE_TASK)).toEqual({
      title: 'Mới',
      assigneeId: null,
      dueDate: null,
      labelIds: [1],
    });
  });
});
