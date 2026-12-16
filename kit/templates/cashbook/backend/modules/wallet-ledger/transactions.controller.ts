import type { Context } from 'hono';
import type { AppEnv } from '../../core/types';
import { getCurrentUserId } from '../auth/index';
import type { JsonCtx } from '../../core/middleware/validate.middleware';
import { parseId } from '../../core/helpers/validation';
import { idParam } from '../../core/helpers/request';
import type { CreateTransactionInput, UpdateTransactionInput } from './transactions.schema';
import { toCsv } from './csv';
import {
  createTransaction,
  deleteTransaction,
  exportTransactions,
  getTransaction,
  listTransactions,
  updateTransaction,
} from './transactions.service';

const TYPE_LABEL: Record<string, string> = {
  income: 'Thu',
  expense: 'Chi',
  transfer: 'Chuyển ví',
  debt_in: 'Thu công nợ',
  debt_out: 'Chi công nợ',
};

export async function listTransactionsHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const q = c.req.query();
  return c.json(await listTransactions(c.env.DB, userId, q));
}

export async function exportTransactionsHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const q = c.req.query();
  const rows = await exportTransactions(c.env.DB, userId, q);
  const csv = toCsv(
    ['Ngày', 'Loại', 'Ví', 'Ví nhận', 'Hạng mục', 'Số tiền', 'Ghi chú'],
    rows.map((r) => [
      r.date,
      TYPE_LABEL[r.type] ?? r.type,
      r.wallet.name,
      r.toWallet?.name ?? '',
      r.category?.name ?? '',
      r.amount,
      r.note,
    ]),
  );
  const period = q.month || 'tat-ca';
  return new Response(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="giao-dich-${period}.csv"`,
      'X-Export-Row-Count': String(rows.length),
    },
  });
}

export async function getTransactionHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy giao dịch này.');
  return c.json(await getTransaction(c.env.DB, userId, id));
}

export async function createTransactionHandler(c: JsonCtx<CreateTransactionInput>) {
  const userId = getCurrentUserId(c)!;
  const tx = await createTransaction(c.env.DB, userId, c.req.valid('json'));
  return c.json(tx, 201);
}

export async function updateTransactionHandler(c: JsonCtx<UpdateTransactionInput>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy giao dịch này.');
  const tx = await updateTransaction(c.env.DB, userId, id, c.req.valid('json'));
  return c.json(tx);
}

export async function deleteTransactionHandler(c: Context<AppEnv>) {
  const userId = getCurrentUserId(c)!;
  const id = parseId(idParam(c), 'Không tìm thấy giao dịch này.');
  await deleteTransaction(c.env.DB, userId, id);
  return c.json({ ok: true });
}
