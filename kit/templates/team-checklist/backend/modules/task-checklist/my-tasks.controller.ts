// LAYER 2 · controllers: personal task views across every workspace of the caller.
import * as myTasksService from './my-tasks.service';
import { currentUser } from '../../core/helpers/request';
import type { Ctx } from '../../core/helpers/request';

export async function myTasks(c: Ctx) {
  return c.json(await myTasksService.myTasks(c.env.DB, currentUser(c), c.req.query()));
}

export async function search(c: Ctx) {
  return c.json(await myTasksService.searchTasks(c.env.DB, currentUser(c), c.req.query()));
}
