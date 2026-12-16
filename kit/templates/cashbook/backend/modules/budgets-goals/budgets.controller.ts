import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { getCurrentUserId } from '../auth/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import { parseId } from '../../core/helpers/validation';
import { idParam } from '../../core/helpers/request';
import type { CopyBudgetInput, UpsertBudgetInput } from './budgets.schema';
import { copyBudgets, deleteBudget, getBudgetsMonth, upsertBudget } from './budgets.service';

export async function getBudgetsHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await getBudgetsMonth(c.env.DB, userId, c.req.query('month')));
}

export async function upsertBudgetHandler(c: JsonCtx<UpsertBudgetInput>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await upsertBudget(c.env.DB, userId, c.req.valid('json')));
}

export async function deleteBudgetHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy ngân sách này.');
  await deleteBudget(c.env.DB, userId, id);
  return c.json({ ok: true });
}

export async function copyBudgetsHandler(c: JsonCtx<CopyBudgetInput>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await copyBudgets(c.env.DB, userId, c.req.valid('json').month));
}
