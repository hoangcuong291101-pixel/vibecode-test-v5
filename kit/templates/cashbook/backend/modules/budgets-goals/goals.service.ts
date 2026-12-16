import type { CreateGoalInput, GoalMoneyInput, UpdateGoalInput } from './goals.schema';
import { BusinessError } from '../../core/errors';
import { formatMoneyText } from '../../core/pure/money';
import { normalise } from '../../core/utils/text';
import { currentMonthVn, isValidDateStr, todayVn } from '../wallet-ledger/index';
import { findWalletById, findWalletByNameKey, hasWalletTransactions } from '../wallet-ledger/index';
import { findTransactionById, insertTransactionRow } from '../wallet-ledger/index';
import { validateTxDate } from '../wallet-ledger/index';
import {
  countUserGoals,
  findGoalRowById,
  listGoalHistoryRows,
  listGoalRows,
} from './goals.repo';
import type { GoalRow } from './goals.repo';


function monthsDiff(fromMonth: string, toMonth: string): number {
  const [y1, m1] = fromMonth.split('-').map(Number);
  const [y2, m2] = toMonth.split('-').map(Number);
  return Math.max(1, (y2 - y1) * 12 + (m2 - m1));
}

export function toGoalDto(g: GoalRow, today: string) {
  const remaining = Math.max(0, g.targetAmount - g.saved);
  const percent = Math.floor((g.saved * 100) / g.targetAmount);
  let status: 'active' | 'achieved' | 'overdue' | 'archived' = 'active';
  if (g.archived === 1) status = 'archived';
  else if (g.saved >= g.targetAmount) status = 'achieved';
  else if (g.targetDate && g.targetDate < today) status = 'overdue';

  let monthsLeft: number | null = null;
  let monthlyNeeded: number | null = null;
  if (g.targetDate && status !== 'achieved' && status !== 'archived') {
    monthsLeft = monthsDiff(currentMonthVn(), g.targetDate.slice(0, 7));
    monthlyNeeded = Math.ceil(remaining / monthsLeft);
  }

  return {
    id: g.id,
    name: g.name,
    color: g.color,
    icon: g.icon,
    walletId: g.walletId,
    targetAmount: g.targetAmount,
    saved: g.saved,
    remaining,
    percent,
    targetDate: g.targetDate,
    monthsLeft,
    monthlyNeeded,
    status,
    achievedAt: g.achievedAt,
    archived: g.archived === 1,
    createdAt: g.createdAt,
    updatedAt: g.updatedAt,
  };
}

export async function listGoals(db: D1Database, userId: number) {
  const today = todayVn();
  const rows = await listGoalRows(db, userId);
  const items = rows.map((r) => toGoalDto(r, today));

  let saved = 0;
  let target = 0;
  let active = 0;
  for (const g of items) {
    if (!g.archived) {
      saved += g.saved;
      target += g.targetAmount;
      if (g.status === 'active' || g.status === 'overdue') active++;
    }
  }

  items.sort((a, b) => {
    const rank = (x: ReturnType<typeof toGoalDto>) =>
      x.archived ? 3 : x.status === 'achieved' ? 2 : x.status === 'overdue' ? 0 : 1;
    const ra = rank(a);
    const rb = rank(b);
    if (ra !== rb) return ra - rb;
    if (a.targetDate && b.targetDate) return a.targetDate.localeCompare(b.targetDate);
    if (a.targetDate) return -1;
    if (b.targetDate) return 1;
    return a.id - b.id;
  });

  return { items, totals: { saved, target, active } };
}

export async function createGoal(db: D1Database, userId: number, input: CreateGoalInput) {
  const cnt = await countUserGoals(db, userId);
  if (cnt >= 20) throw new BusinessError(400, 'Bạn đã có tối đa 20 mục tiêu.');

  const today = todayVn();
  if (input.targetDate) {
    if (!isValidDateStr(input.targetDate) || input.targetDate <= today) {
      throw new BusinessError(400, 'Hạn phải sau hôm nay.');
    }
  }

  const nameKey = normalise(input.name).trim();
  const existingWallet = await findWalletByNameKey(db, userId, nameKey);
  if (existingWallet) throw new BusinessError(400, 'Đã có ví hoặc mục tiêu tên này.');

  const now = new Date().toISOString();
  const wRes = await db
    .prepare(
      `INSERT INTO wallets (user_id, name, name_key, kind, color, opening_balance, archived, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, 'goal', ?, 0, 0, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM wallets WHERE user_id = ?), ?, ?)`,
    )
    .bind(userId, input.name, nameKey, input.color, userId, now, now)
    .run();

  const walletId = wRes.meta.last_row_id;
  const gRes = await db
    .prepare(
      `INSERT INTO goals (user_id, wallet_id, name, name_key, target_amount, target_date, color, icon, achieved_at, archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL, 0, ?, ?)`,
    )
    .bind(userId, walletId, input.name, nameKey, input.targetAmount, input.targetDate ?? null, input.color, input.icon, now, now)
    .run();

  const created = await findGoalRowById(db, userId, gRes.meta.last_row_id);
  if (!created) throw new BusinessError(404, 'Không tìm thấy mục tiêu này.');
  return toGoalDto(created, today);
}

export async function updateGoal(db: D1Database, userId: number, id: number, input: UpdateGoalInput) {
  const today = todayVn();
  const current = await findGoalRowById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy mục tiêu này.');

  if (input.archived === true && current.saved !== 0) {
    throw new BusinessError(400, 'Hãy rút hết tiền về ví khác trước khi lưu trữ mục tiêu.');
  }

  let nextNameKey = current.nameKey;
  if (input.name !== undefined) {
    nextNameKey = normalise(input.name).trim();
    const dup = await findWalletByNameKey(db, userId, nextNameKey);
    if (dup && dup.id !== current.walletId) {
      throw new BusinessError(400, 'Đã có ví hoặc mục tiêu tên này.');
    }
  }

  if (input.targetDate && !isValidDateStr(input.targetDate)) {
    throw new BusinessError(400, 'Ngày không hợp lệ.');
  }

  const nextName = input.name ?? current.name;
  const nextColor = input.color ?? current.color;
  const nextTarget = input.targetAmount ?? current.targetAmount;
  const nextDate = input.targetDate !== undefined ? input.targetDate : current.targetDate;
  const nextIcon = input.icon ?? current.icon;
  const nextArchived = input.archived !== undefined ? (input.archived ? 1 : 0) : current.archived;
  const nextAchievedAt = current.saved >= nextTarget ? (current.achievedAt ?? new Date().toISOString()) : null;
  const now = new Date().toISOString();

  await db.batch([
    db
      .prepare(
        `UPDATE goals
         SET name = ?, name_key = ?, target_amount = ?, target_date = ?, color = ?, icon = ?, achieved_at = ?, archived = ?, updated_at = ?
         WHERE user_id = ? AND id = ?`,
      )
      .bind(nextName, nextNameKey, nextTarget, nextDate, nextColor, nextIcon, nextAchievedAt, nextArchived, now, userId, id),
    db
      .prepare('UPDATE wallets SET name = ?, name_key = ?, color = ?, archived = ?, updated_at = ? WHERE user_id = ? AND id = ?')
      .bind(nextName, nextNameKey, nextColor, nextArchived, now, userId, current.walletId),
  ]);

  const updated = await findGoalRowById(db, userId, id);
  if (!updated) throw new BusinessError(404, 'Không tìm thấy mục tiêu này.');
  return toGoalDto(updated, today);
}

export async function deleteGoal(db: D1Database, userId: number, id: number): Promise<void> {
  const current = await findGoalRowById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy mục tiêu này.');

  if (await hasWalletTransactions(db, userId, current.walletId)) {
    throw new BusinessError(400, 'Mục tiêu đã có lịch sử góp, hãy lưu trữ thay vì xoá.');
  }

  await db.batch([
    db.prepare('DELETE FROM goals WHERE user_id = ? AND id = ?').bind(userId, id),
    db.prepare('DELETE FROM wallets WHERE user_id = ? AND id = ?').bind(userId, current.walletId),
  ]);
}

export async function contributeGoal(db: D1Database, userId: number, id: number, input: GoalMoneyInput) {
  const today = todayVn();
  const current = await findGoalRowById(db, userId, id);
  if (!current || current.archived === 1) throw new BusinessError(404, 'Không tìm thấy mục tiêu này.');

  const date = input.date || today;
  validateTxDate(date);

  const wallet = await findWalletById(db, userId, input.walletId);
  if (!wallet || wallet.kind === 'goal') throw new BusinessError(400, 'Vui lòng chọn ví.');
  if (wallet.archived) throw new BusinessError(400, 'Ví này đã ẩn.');

  const note = input.note || `Góp ${current.name}`;
  const now = new Date().toISOString();
  const txId = await insertTransactionRow(db, {
    userId,
    type: 'transfer',
    amount: input.amount,
    walletId: input.walletId,
    toWalletId: current.walletId,
    categoryId: null,
    date,
    note,
    searchText: normalise(note).trim(),
    now,
  });

  const newSaved = current.saved + input.amount;
  const justAchieved = current.achievedAt === null && newSaved >= current.targetAmount;
  if (justAchieved) {
    await db
      .prepare('UPDATE goals SET achieved_at = ?, updated_at = ? WHERE user_id = ? AND id = ?')
      .bind(now, now, userId, id)
      .run();
  }

  const updated = await findGoalRowById(db, userId, id);
  const tx = await findTransactionById(db, userId, txId);
  return { goal: toGoalDto(updated!, today), transaction: tx!, justAchieved };
}

export async function withdrawGoal(db: D1Database, userId: number, id: number, input: GoalMoneyInput) {
  const today = todayVn();
  const current = await findGoalRowById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy mục tiêu này.');

  if (input.amount > current.saved) {
    throw new BusinessError(400, `Mục tiêu chỉ còn ${formatMoneyText(current.saved)}.`);
  }

  const date = input.date || today;
  validateTxDate(date);

  const wallet = await findWalletById(db, userId, input.walletId);
  if (!wallet || wallet.kind === 'goal') throw new BusinessError(400, 'Vui lòng chọn ví.');
  if (wallet.archived) throw new BusinessError(400, 'Ví này đã ẩn.');

  const note = input.note || `Rút từ ${current.name}`;
  const now = new Date().toISOString();
  const txId = await insertTransactionRow(db, {
    userId,
    type: 'transfer',
    amount: input.amount,
    walletId: current.walletId,
    toWalletId: input.walletId,
    categoryId: null,
    date,
    note,
    searchText: normalise(note).trim(),
    now,
  });

  const newSaved = current.saved - input.amount;
  if (current.achievedAt !== null && newSaved < current.targetAmount) {
    await db
      .prepare('UPDATE goals SET achieved_at = NULL, updated_at = ? WHERE user_id = ? AND id = ?')
      .bind(now, userId, id)
      .run();
  }

  const updated = await findGoalRowById(db, userId, id);
  const tx = await findTransactionById(db, userId, txId);
  return { goal: toGoalDto(updated!, today), transaction: tx!, justAchieved: false };
}

export async function getGoalHistory(db: D1Database, userId: number, id: number) {
  const current = await findGoalRowById(db, userId, id);
  if (!current) throw new BusinessError(404, 'Không tìm thấy mục tiêu này.');
  const rows = await listGoalHistoryRows(db, userId, current.walletId);
  return {
    items: rows.map((r) => ({
      id: r.id,
      date: r.date,
      direction: r.direction,
      amount: r.amount,
      wallet: { id: r.otherWalletId, name: r.otherWalletName },
      note: r.note,
    })),
  };
}
