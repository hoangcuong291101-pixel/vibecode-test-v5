import type { CreateTransactionInput, UpdateTransactionInput } from './transactions.schema';
import { BusinessError } from '../../core/errors';
import { normalise } from '../../core/utils/text';
import { addDays, isValidDateStr, parseMonth, todayVn } from './period';
import { findWalletById } from './wallets.repo';
import { findCategoryById } from './categories.repo';
import {
  deleteTransactionRow,
  findTransactionById,
  insertTransactionRow,
  listTransactionsForExport,
  listTransactionsPage,
  updateTransactionRow,
} from './transactions.repo';
import type { TransactionDto, TxFilter } from './transactions.repo';

const PAGE_SIZE = 50;

export function validateTxDate(date: string): void {
  if (!isValidDateStr(date) || date < '2000-01-01' || date > addDays(todayVn(), 365)) {
    throw new BusinessError(400, 'Ngày không hợp lệ.');
  }
}

export async function validateWalletAndCategory(
  db: D1Database,
  userId: number,
  params: {
    type: 'income' | 'expense' | 'transfer';
    walletId: number;
    toWalletId: number | null;
    categoryId: number | null;
    prevWalletId?: number;
    prevToWalletId?: number | null;
    prevCategoryId?: number | null;
  },
): Promise<{ categoryName: string }> {
  const wallet = await findWalletById(db, userId, params.walletId);
  if (!wallet) throw new BusinessError(400, 'Vui lòng chọn ví.');
  if (wallet.archived && params.walletId !== params.prevWalletId) {
    throw new BusinessError(400, 'Ví này đã ẩn.');
  }
  if (wallet.kind === 'goal' && params.type !== 'transfer') {
    throw new BusinessError(400, 'Ví mục tiêu chỉ dùng để chuyển tiền.');
  }

  if (params.type === 'transfer') {
    if (!params.toWalletId) throw new BusinessError(400, 'Vui lòng chọn ví nhận.');
    if (params.toWalletId === params.walletId) throw new BusinessError(400, 'Ví nhận phải khác ví chuyển.');
    const toWallet = await findWalletById(db, userId, params.toWalletId);
    if (!toWallet) throw new BusinessError(400, 'Vui lòng chọn ví nhận.');
    if (toWallet.archived && params.toWalletId !== params.prevToWalletId) {
      throw new BusinessError(400, 'Ví này đã ẩn.');
    }
    if (params.categoryId !== null) throw new BusinessError(400, 'Dữ liệu gửi lên không hợp lệ.');
    return { categoryName: '' };
  }

  if (params.toWalletId !== null) throw new BusinessError(400, 'Dữ liệu gửi lên không hợp lệ.');
  if (!params.categoryId) throw new BusinessError(400, 'Vui lòng chọn hạng mục.');
  const category = await findCategoryById(db, userId, params.categoryId);
  if (!category) throw new BusinessError(400, 'Vui lòng chọn hạng mục.');
  if (category.archived && params.categoryId !== params.prevCategoryId) {
    throw new BusinessError(400, 'Hạng mục này đã ẩn.');
  }
  if (category.kind !== params.type) {
    throw new BusinessError(400, 'Hạng mục không khớp loại giao dịch.');
  }
  return { categoryName: category.name };
}

export function buildTxFilter(query: {
  month?: string;
  from?: string;
  to?: string;
  type?: string;
  walletId?: string;
  categoryId?: string;
  q?: string;
}): TxFilter {
  const filter: TxFilter = {};
  if (query.from || query.to) {
    if (!query.from || !query.to || !isValidDateStr(query.from) || !isValidDateStr(query.to) || query.from > query.to) {
      throw new BusinessError(400, 'Khoảng ngày không hợp lệ.');
    }
    filter.from = query.from;
    filter.to = query.to;
  } else if (query.month) {
    const m = parseMonth(query.month);
    filter.from = m.from;
    filter.to = m.to;
  }
  if (query.type) filter.type = query.type;
  if (query.walletId && /^[1-9]\d*$/.test(query.walletId)) filter.walletId = Number(query.walletId);
  if (query.categoryId && /^[1-9]\d*$/.test(query.categoryId)) filter.categoryId = Number(query.categoryId);
  if (query.q && query.q.trim()) filter.qNorm = normalise(query.q.trim());
  return filter;
}

export async function listTransactions(
  db: D1Database,
  userId: number,
  query: Parameters<typeof buildTxFilter>[0] & { page?: string },
) {
  const filter = buildTxFilter(query);
  const page = query.page && /^[1-9]\d*$/.test(query.page) ? Number(query.page) : 1;
  const res = await listTransactionsPage(db, userId, filter, page, PAGE_SIZE);
  return { ...res, page, pageSize: PAGE_SIZE };
}

export async function exportTransactions(
  db: D1Database,
  userId: number,
  query: Parameters<typeof buildTxFilter>[0],
) {
  const filter = buildTxFilter(query);
  const rows = await listTransactionsForExport(db, userId, filter, 10001);
  if (rows.length > 10000) {
    throw new BusinessError(400, 'Dữ liệu vượt quá 10.000 dòng, hãy thu hẹp bộ lọc.');
  }
  return rows;
}

export async function getTransaction(db: D1Database, userId: number, id: number): Promise<TransactionDto> {
  const tx = await findTransactionById(db, userId, id);
  if (!tx) throw new BusinessError(404, 'Không tìm thấy giao dịch này.');
  return tx;
}

export async function createTransaction(
  db: D1Database,
  userId: number,
  input: CreateTransactionInput,
): Promise<TransactionDto> {
  validateTxDate(input.date);
  const toWalletId = input.type === 'transfer' ? (input.toWalletId ?? null) : null;
  const categoryId = input.type === 'transfer' ? null : (input.categoryId ?? null);
  const { categoryName } = await validateWalletAndCategory(db, userId, {
    type: input.type,
    walletId: input.walletId,
    toWalletId,
    categoryId,
  });

  const note = input.note ?? '';
  const searchText = `${normalise(note).trim()} ${normalise(categoryName).trim()}`.trim();
  const now = new Date().toISOString();
  const id = await insertTransactionRow(db, {
    userId,
    type: input.type,
    amount: input.amount,
    walletId: input.walletId,
    toWalletId,
    categoryId,
    date: input.date,
    note,
    searchText,
    now,
  });

  const created = await findTransactionById(db, userId, id);
  if (!created) throw new BusinessError(404, 'Không tìm thấy giao dịch này.');
  return created;
}

export async function updateTransaction(
  db: D1Database,
  userId: number,
  id: number,
  input: UpdateTransactionInput,
): Promise<TransactionDto> {
  const current = await findTransactionById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy giao dịch này.');
  if (current.debtId !== null) {
    throw new BusinessError(400, 'Giao dịch này thuộc một khoản nợ, hãy sửa trong mục Công nợ.');
  }

  const nextType = (input.type ?? current.type) as 'income' | 'expense' | 'transfer';
  const nextWalletId = input.walletId ?? current.wallet.id;
  const nextToWalletId =
    input.toWalletId !== undefined ? input.toWalletId : (nextType === 'transfer' ? (current.toWallet?.id ?? null) : null);
  const nextCategoryId =
    input.categoryId !== undefined ? input.categoryId : (nextType === 'transfer' ? null : (current.category?.id ?? null));
  const nextDate = input.date ?? current.date;
  const nextNote = input.note ?? current.note;

  validateTxDate(nextDate);
  const { categoryName } = await validateWalletAndCategory(db, userId, {
    type: nextType,
    walletId: nextWalletId,
    toWalletId: nextToWalletId,
    categoryId: nextCategoryId,
    prevWalletId: current.wallet.id,
    prevToWalletId: current.toWallet?.id ?? null,
    prevCategoryId: current.category?.id ?? null,
  });

  const searchText = `${normalise(nextNote).trim()} ${normalise(categoryName).trim()}`.trim();
  await updateTransactionRow(db, userId, id, {
    type: nextType,
    amount: input.amount ?? current.amount,
    walletId: nextWalletId,
    toWalletId: nextToWalletId,
    categoryId: nextCategoryId,
    date: nextDate,
    note: nextNote,
    searchText,
    now: new Date().toISOString(),
  });

  const updated = await findTransactionById(db, userId, id);
  if (!updated) throw new BusinessError(404, 'Không tìm thấy giao dịch này.');
  return updated;
}

export async function deleteTransaction(db: D1Database, userId: number, id: number): Promise<void> {
  const current = await findTransactionById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy giao dịch này.');
  if (current.debtId !== null) {
    throw new BusinessError(400, 'Giao dịch này thuộc một khoản nợ, hãy sửa trong mục Công nợ.');
  }
  await deleteTransactionRow(db, userId, id);
}

export { deleteTransactionRow, findTransactionById, insertTransactionRow, listTransactionsPage } from './transactions.repo';
