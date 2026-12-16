import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { getCurrentUserId } from '../auth/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import { parseId } from '../../core/helpers/validation';
import { idParam } from '../../core/helpers/request';
import type { CreateDebtInput, CreatePaymentInput, UpdateDebtInput } from './debts.schema';
import {
  addDebtPayment,
  createDebt,
  deleteDebt,
  getDebtDetail,
  listDebts,
  removeDebtPayment,
  updateDebt,
} from './debts.service';

export async function listDebtsHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await listDebts(c.env.DB, userId, c.req.query()));
}

export async function getDebtHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy khoản nợ này.');
  return c.json(await getDebtDetail(c.env.DB, userId, id));
}

export async function createDebtHandler(c: JsonCtx<CreateDebtInput>) {
  const userId = getCurrentUserId(c)!;
  return c.json(await createDebt(c.env.DB, userId, c.req.valid('json')), 201);
}

export async function updateDebtHandler(c: JsonCtx<UpdateDebtInput>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy khoản nợ này.');
  return c.json(await updateDebt(c.env.DB, userId, id, c.req.valid('json')));
}

export async function deleteDebtHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy khoản nợ này.');
  await deleteDebt(c.env.DB, userId, id);
  return c.json({ ok: true });
}

export async function addDebtPaymentHandler(c: JsonCtx<CreatePaymentInput>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy khoản nợ này.');
  return c.json(await addDebtPayment(c.env.DB, userId, id, c.req.valid('json')), 201);
}

export async function removeDebtPaymentHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy khoản nợ này.');
  const txId = parseId(idParam(c, 'txId'), 'Không tìm thấy lần trả này.');
  return c.json(await removeDebtPayment(c.env.DB, userId, id, txId));
}
