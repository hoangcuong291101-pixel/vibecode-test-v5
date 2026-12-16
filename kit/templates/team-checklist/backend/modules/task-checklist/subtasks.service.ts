// LAYER 3 · services: subtasks (a plain checklist: title + done). Anyone who sees the parent task may add, edit, tick and delete them.
import { parseInput } from '../../core/helpers/input';
import { BusinessError } from '../../core/errors';
import * as subtasksRepository from './subtasks.repo';
import type { Subtask } from './subtasks.repo';
import type { Access } from '../team-workspace/index';
import { parseId } from '../../core/helpers/validation';
import { addSubtaskCountSchema } from './subtasks.schema';
import type { AddSubtaskInput, UpdateSubtaskInput } from './subtasks.schema';
import { TASK_NOT_FOUND, loadVisibleTask } from './task-access.service';

const NOT_FOUND = 'Không tìm thấy việc con này.';

async function loadSubtask(access: Access, rawId: string): Promise<Subtask> {
  const subtask = await subtasksRepository.findSubtask(access.db, access.workspaceId, parseId(rawId, NOT_FOUND));
  if (!subtask) throw new BusinessError(404, NOT_FOUND);
  // A subtask of a task outside the caller's visibility is 404 too.
  await loadVisibleTask(access, subtask.taskId);
  return subtask;
}

export async function addSubtask(access: Access, rawTaskId: string, parse: () => AddSubtaskInput): Promise<Subtask> {
  const task = await loadVisibleTask(access, parseId(rawTaskId, TASK_NOT_FOUND));
  const { title } = parse();
  parseInput(addSubtaskCountSchema, await subtasksRepository.countSubtasks(access.db, task.id));
  return subtasksRepository.insertSubtask(access.db, access.workspaceId, task.id, title, new Date().toISOString());
}

export async function updateSubtask(access: Access, rawId: string, parse: () => UpdateSubtaskInput): Promise<Subtask> {
  const current = await loadSubtask(access, rawId);
  const input = parse();
  const title = input.title ?? current.title;
  const done = input.done ?? current.done;
  await subtasksRepository.updateSubtask(access.db, current.id, title, done, new Date().toISOString());
  return { ...current, title, done };
}

export async function deleteSubtask(access: Access, rawId: string): Promise<void> {
  const current = await loadSubtask(access, rawId);
  await subtasksRepository.deleteSubtask(access.db, current.id);
}
