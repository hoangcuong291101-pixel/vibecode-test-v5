// LAYER 2 · controllers: tasks, subtasks and comments of the current workspace.
import { getAccess } from '../team-workspace/index';
import * as commentsService from './comments.service';
import * as subtasksService from './subtasks.service';
import * as tasksService from './task.service';
import { idParam } from '../../core/helpers/request';
import type { Ctx } from '../../core/helpers/request';
import type { DeferredJsonCtx, JsonCtx } from '../../core/middleware/validate.middleware';
import type { AddCommentInput, EditCommentInput } from './comments.schema';
import type { AddSubtaskInput, UpdateSubtaskInput } from './subtasks.schema';
import type { CreateTaskInput, UpdateTaskInput } from './tasks.schema';

export async function listTasks(c: Ctx) {
  return c.json(await tasksService.listTasks(getAccess(c), c.req.query()));
}

export async function getTask(c: Ctx) {
  return c.json(await tasksService.getTask(getAccess(c), idParam(c)));
}

export async function createTask(c: JsonCtx<CreateTaskInput>) {
  return c.json(await tasksService.createTask(getAccess(c), c.req.valid('json')), 201);
}

export async function updateTask(c: DeferredJsonCtx<UpdateTaskInput>) {
  return c.json(await tasksService.updateTask(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function deleteTask(c: Ctx) {
  await tasksService.deleteTask(getAccess(c), idParam(c));
  return c.json({ ok: true });
}

export async function addSubtask(c: DeferredJsonCtx<AddSubtaskInput>) {
  return c.json(await subtasksService.addSubtask(getAccess(c), idParam(c), c.req.valid('json')), 201);
}

export async function updateSubtask(c: DeferredJsonCtx<UpdateSubtaskInput>) {
  return c.json(await subtasksService.updateSubtask(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function deleteSubtask(c: Ctx) {
  await subtasksService.deleteSubtask(getAccess(c), idParam(c));
  return c.json({ ok: true });
}

export async function listComments(c: Ctx) {
  return c.json(await commentsService.listComments(getAccess(c), idParam(c)));
}

export async function addComment(c: DeferredJsonCtx<AddCommentInput>) {
  return c.json(await commentsService.addComment(getAccess(c), idParam(c), c.req.valid('json')), 201);
}

export async function editComment(c: DeferredJsonCtx<EditCommentInput>) {
  return c.json(await commentsService.editComment(getAccess(c), idParam(c), c.req.valid('json')));
}

export async function deleteComment(c: Ctx) {
  await commentsService.deleteComment(getAccess(c), idParam(c));
  return c.json({ ok: true });
}
