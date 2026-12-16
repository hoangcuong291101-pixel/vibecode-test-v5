import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { getCurrentUserId } from '../auth/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import { parseId } from '../../core/helpers/validation';
import { idParam } from '../../core/helpers/request';
import type { CreateRecurringInput, UpdateRecurringInput } from './recurring.schema';
import {
  createRecurring,
  deleteRecurring,
  generateDue,
  listRecurring,
  updateRecurring,
} from './recurring.service';

export async function listRecurringHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await listRecurring(c.env.DB, userId));
}

export async function createRecurringHandler(c: JsonCtx<CreateRecurringInput>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await createRecurring(c.env.DB, userId, c.req.valid('json')), 201);
}

export async function updateRecurringHandler(c: JsonCtx<UpdateRecurringInput>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy định kỳ này.');
  return c.json(await updateRecurring(c.env.DB, userId, id, c.req.valid('json')));
}

export async function deleteRecurringHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy định kỳ này.');
  await deleteRecurring(c.env.DB, userId, id);
  return c.json({ ok: true });
}

export async function runRecurringHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await generateDue(c.env.DB, userId));
}
