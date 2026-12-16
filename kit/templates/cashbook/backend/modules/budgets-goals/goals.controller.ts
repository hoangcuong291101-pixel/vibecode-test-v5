import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { getCurrentUserId } from '../auth/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import { parseId } from '../../core/helpers/validation';
import { idParam } from '../../core/helpers/request';
import type { CreateGoalInput, GoalMoneyInput, UpdateGoalInput } from './goals.schema';
import {
  contributeGoal,
  createGoal,
  deleteGoal,
  getGoalHistory,
  listGoals,
  updateGoal,
  withdrawGoal,
} from './goals.service';

export async function listGoalsHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await listGoals(c.env.DB, userId));
}

export async function createGoalHandler(c: JsonCtx<CreateGoalInput>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await createGoal(c.env.DB, userId, c.req.valid('json')), 201);
}

export async function updateGoalHandler(c: JsonCtx<UpdateGoalInput>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy mục tiêu này.');
  return c.json(await updateGoal(c.env.DB, userId, id, c.req.valid('json')));
}

export async function deleteGoalHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy mục tiêu này.');
  await deleteGoal(c.env.DB, userId, id);
  return c.json({ ok: true });
}

export async function contributeGoalHandler(c: JsonCtx<GoalMoneyInput>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy mục tiêu này.');
  return c.json(await contributeGoal(c.env.DB, userId, id, c.req.valid('json')), 201);
}

export async function withdrawGoalHandler(c: JsonCtx<GoalMoneyInput>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy mục tiêu này.');
  return c.json(await withdrawGoal(c.env.DB, userId, id, c.req.valid('json')), 201);
}

export async function getGoalHistoryHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy mục tiêu này.');
  return c.json(await getGoalHistory(c.env.DB, userId, id));
}
