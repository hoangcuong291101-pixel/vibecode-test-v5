import type { CreateDebtInput, CreatePaymentInput, DebtKind, UpdateDebtInput } from './debts.schema';
import { BusinessError } from '../../core/errors';
import { formatMoneyText } from '../../core/pure/money';
import { normalise } from '../../core/utils/text';
import { addDays, daysBetween, isValidDateStr, todayVn } from '../wallet-ledger/index';
import { findWalletById } from '../wallet-ledger/index';
import { deleteTransactionRow, insertTransactionRow } from '../wallet-ledger/index';
import {
  countUserDebts,
  deleteDebtAndTransactions,
  findDebtPayment,
  findDebtRowById,
  insertDebtRow,
  listDebtPayments,
  listDebtRows,
  updateDebtRow,
  updateOpeningDebtTxAmount,
} from './debts.repo';
import type { DebtRow } from './debts.repo';

export type DebtStatus = 'open' | 'overdue' | 'settled';

export type DebtDto = {
  id: number;
  kind: DebtKind;
  counterparty: string;
  principal: number;
  paid: number;
  remaining: number;
  startDate: string;
  dueDate: string | null;
  note: string;
  status: DebtStatus;
  daysToDue: number | null;
  openingWallet: { id: number; name: string } | null;
  createdAt: string;
  updatedAt: string;
};


export function toDebtDto(row: DebtRow, today: string): DebtDto {
  const remaining = Math.max(0, row.principal - row.paid);
  let status: DebtStatus = 'open';
  if (remaining === 0) {
    status = 'settled';
  } else if (row.dueDate && row.dueDate < today) {
    status = 'overdue';
  }
  const daysToDue = row.dueDate ? daysBetween(today, row.dueDate) : null;
  return {
    id: row.id,
    kind: row.kind,
    counterparty: row.counterparty,
    principal: row.principal,
    paid: row.paid,
    remaining,
    startDate: row.startDate,
    dueDate: row.dueDate,
    note: row.note,
    status,
    daysToDue,
    openingWallet: row.openingWalletId && row.openingWalletName
      ? { id: row.openingWalletId, name: row.openingWalletName }
      : null,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export function sortDebts(items: DebtDto[]): DebtDto[] {
  return items.sort((a, b) => {
    const aSettled = a.status === 'settled' ? 1 : 0;
    const bSettled = b.status === 'settled' ? 1 : 0;
    if (aSettled !== bSettled) return aSettled - bSettled;
    if (!aSettled) {
      if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
      if (a.dueDate) return -1;
      if (b.dueDate) return 1;
      return a.id - b.id;
    }
    return b.updatedAt.localeCompare(a.updatedAt);
  });
}

export async function listDebts(
  db: D1Database,
  userId: number,
  filter: { kind?: string; status?: string },
) {
  const today = todayVn();
  const rows = await listDebtRows(db, userId);
  const all = rows.map((r) => toDebtDto(r, today));

  let lendRemaining = 0;
  let borrowRemaining = 0;
  let overdueCount = 0;
  for (const d of all) {
    if (d.kind === 'lend') lendRemaining += d.remaining;
    else borrowRemaining += d.remaining;
    if (d.status === 'overdue') overdueCount++;
  }

  const statusFilter = filter.status || 'open';
  const filtered = all.filter((d) => {
    if (filter.kind && filter.kind !== 'all' && d.kind !== filter.kind) return false;
    if (statusFilter === 'all') return true;
    if (statusFilter === 'open') return d.status === 'open' || d.status === 'overdue';
    return d.status === statusFilter;
  });

  sortDebts(filtered);

  return {
    items: filtered,
    totals: { lendRemaining, borrowRemaining, overdueCount },
  };
}

export async function getDebtDetail(db: D1Database, userId: number, id: number) {
  const row = await findDebtRowById(db, userId, id);
  if (!row) throw new BusinessError(404, 'Không tìm thấy khoản nợ này.');
  const payments = await listDebtPayments(db, userId, id, row.kind);
  return {
    ...toDebtDto(row, todayVn()),
    payments: payments.map((p) => ({
      id: p.id,
      amount: p.amount,
      date: p.date,
      wallet: { id: p.walletId, name: p.walletName },
      note: p.note,
    })),
  };
}

export async function createDebt(db: D1Database, userId: number, input: CreateDebtInput) {
  const cnt = await countUserDebts(db, userId);
  if (cnt >= 500) throw new BusinessError(400, 'Bạn đã có tối đa 500 khoản nợ.');

  const today = todayVn();
  if (!isValidDateStr(input.startDate) || input.startDate > addDays(today, 365)) {
    throw new BusinessError(400, 'Ngày không hợp lệ.');
  }
  if (input.dueDate && (!isValidDateStr(input.dueDate) || input.dueDate < input.startDate)) {
    throw new BusinessError(400, 'Hạn trả phải sau ngày bắt đầu.');
  }

  if (input.walletId !== undefined && input.walletId !== null) {
    const wallet = await findWalletById(db, userId, input.walletId);
    if (!wallet) throw new BusinessError(400, 'Vui lòng chọn ví.');
    if (wallet.archived) throw new BusinessError(400, 'Ví này đã ẩn.');
    if (wallet.kind === 'goal') throw new BusinessError(400, 'Ví mục tiêu chỉ dùng để chuyển tiền.');
  }

  const now = new Date().toISOString();
  const debtId = await insertDebtRow(db, {
    userId,
    kind: input.kind,
    counterparty: input.counterparty,
    counterpartyKey: normalise(input.counterparty).trim(),
    principal: input.principal,
    startDate: input.startDate,
    dueDate: input.dueDate ?? null,
    note: input.note ?? '',
    now,
  });

  if (input.walletId) {
    const openType = input.kind === 'lend' ? 'debt_out' : 'debt_in';
    const openNote = input.kind === 'lend' ? `Cho vay: ${input.counterparty}` : `Vay: ${input.counterparty}`;
    await insertTransactionRow(db, {
      userId,
      type: openType,
      amount: input.principal,
      walletId: input.walletId,
      toWalletId: null,
      categoryId: null,
      debtId,
      date: input.startDate,
      note: openNote,
      searchText: normalise(openNote).trim(),
      now,
    });
  }

  return getDebtDetail(db, userId, debtId);
}

export async function updateDebt(
  db: D1Database,
  userId: number,
  id: number,
  input: UpdateDebtInput,
  rawBody?: Record<string, unknown>,
) {
  const current = await findDebtRowById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy khoản nợ này.');
  if (rawBody && 'kind' in rawBody && rawBody.kind !== current.kind) {
    throw new BusinessError(400, 'Không đổi được loại khoản nợ.');
  }
  if (input.principal !== undefined && input.principal < current.paid) {
    throw new BusinessError(400, 'Số gốc không được nhỏ hơn số đã trả.');
  }
  if (input.dueDate && (!isValidDateStr(input.dueDate) || input.dueDate < current.startDate)) {
    throw new BusinessError(400, 'Hạn trả phải sau ngày bắt đầu.');
  }

  const now = new Date().toISOString();
  await updateDebtRow(db, userId, id, {
    counterparty: input.counterparty,
    counterpartyKey: input.counterparty ? normalise(input.counterparty).trim() : undefined,
    principal: input.principal,
    dueDate: input.dueDate,
    note: input.note,
    now,
  });

  if (input.principal !== undefined) {
    await updateOpeningDebtTxAmount(db, userId, id, current.kind, input.principal, now);
  }

  return getDebtDetail(db, userId, id);
}

export async function deleteDebt(db: D1Database, userId: number, id: number): Promise<void> {
  const current = await findDebtRowById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy khoản nợ này.');
  await deleteDebtAndTransactions(db, userId, id);
}

export async function addDebtPayment(db: D1Database, userId: number, id: number, input: CreatePaymentInput) {
  const current = await findDebtRowById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy khoản nợ này.');

  const remaining = current.principal - current.paid;
  if (remaining <= 0) throw new BusinessError(400, 'Khoản nợ đã trả xong.');
  if (input.amount > remaining) {
    throw new BusinessError(400, `Số tiền trả vượt số còn nợ (${formatMoneyText(remaining)}).`);
  }
  if (!isValidDateStr(input.date) || input.date < current.startDate || input.date > addDays(todayVn(), 365)) {
    throw new BusinessError(400, 'Ngày không hợp lệ.');
  }

  const wallet = await findWalletById(db, userId, input.walletId);
  if (!wallet) throw new BusinessError(400, 'Vui lòng chọn ví.');
  if (wallet.archived) throw new BusinessError(400, 'Ví này đã ẩn.');
  if (wallet.kind === 'goal') throw new BusinessError(400, 'Ví mục tiêu chỉ dùng để chuyển tiền.');

  const repayType = current.kind === 'lend' ? 'debt_in' : 'debt_out';
  const defaultNote = current.kind === 'lend' ? `Thu nợ: ${current.counterparty}` : `Trả nợ: ${current.counterparty}`;
  const note = input.note || defaultNote;
  const now = new Date().toISOString();

  await insertTransactionRow(db, {
    userId,
    type: repayType,
    amount: input.amount,
    walletId: input.walletId,
    toWalletId: null,
    categoryId: null,
    debtId: id,
    date: input.date,
    note,
    searchText: normalise(note).trim(),
    now,
  });

  return getDebtDetail(db, userId, id);
}

export async function removeDebtPayment(db: D1Database, userId: number, debtId: number, txId: number) {
  const current = await findDebtRowById(db, userId, debtId);
  if (!current) throw new BusinessError(404, 'Không tìm thấy khoản nợ này.');

  const payment = await findDebtPayment(db, userId, debtId, txId, current.kind);
  if (!payment) throw new BusinessError(404, 'Không tìm thấy lần trả này.');

  await deleteTransactionRow(db, userId, txId);
  return getDebtDetail(db, userId, debtId);
}
