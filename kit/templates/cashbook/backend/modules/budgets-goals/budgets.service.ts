import type { UpsertBudgetInput } from './budgets.schema';
import { BusinessError } from '../../core/errors';
import { currentMonthVn, daysBetween, parseMonth, previousMonth, todayVn } from '../wallet-ledger/index';
import { findCategoryById } from '../wallet-ledger/index';
import {
  copyBudgetsFromMonth,
  deleteBudgetRow,
  findBudgetById,
  hasBudgetsInMonth,
  listBudgetsForMonth,
  listUnbudgetedForMonth,
  upsertBudgetRow,
} from './budgets.repo';

const STATUS_RANK = { over: 0, near: 1, ok: 2 } as const;

function budgetStatus(percent: number): 'ok' | 'near' | 'over' {
  if (percent > 100) return 'over';
  if (percent >= 80) return 'near';
  return 'ok';
}

export async function getBudgetsMonth(db: D1Database, userId: number, monthParam?: string) {
  const { month, from, to } = parseMonth(monthParam || currentMonthVn());
  const curMonth = currentMonthVn();
  const isCurrent = month === curMonth;
  const daysLeft = isCurrent ? daysBetween(todayVn(), to) + 1 : null;

  const [rows, unbudgetedRows, previousMonthHasBudgets] = await Promise.all([
    listBudgetsForMonth(db, userId, month, from, to),
    listUnbudgetedForMonth(db, userId, month, from, to),
    hasBudgetsInMonth(db, userId, previousMonth(month)),
  ]);

  let totalBudget = 0;
  let totalSpent = 0;

  const items = rows
    .map((r) => {
      totalBudget += r.amount;
      totalSpent += r.spent;
      const remaining = r.amount - r.spent;
      const percent = Math.round((r.spent * 100) / r.amount);
      const status = budgetStatus(percent);
      return {
        id: r.id,
        category: {
          id: r.categoryId,
          name: r.categoryName,
          color: r.categoryColor,
          icon: r.categoryIcon,
        },
        amount: r.amount,
        spent: r.spent,
        remaining,
        percent,
        status,
      };
    })
    .sort((a, b) => {
      const rankDiff = STATUS_RANK[a.status] - STATUS_RANK[b.status];
      return rankDiff !== 0 ? rankDiff : b.percent - a.percent;
    });

  const totalRemaining = totalBudget - totalSpent;
  const dailyAllowance =
    isCurrent && daysLeft !== null && daysLeft > 0
      ? Math.floor(Math.max(totalRemaining, 0) / daysLeft)
      : null;

  return {
    month,
    isCurrent,
    daysLeft,
    totals: {
      budget: totalBudget,
      spent: totalSpent,
      remaining: totalRemaining,
      dailyAllowance,
    },
    items,
    unbudgeted: unbudgetedRows.map((u) => ({
      category: {
        id: u.categoryId,
        name: u.categoryName,
        color: u.categoryColor,
        icon: u.categoryIcon,
      },
      spent: u.spent,
    })),
    previousMonthHasBudgets,
  };
}

export async function upsertBudget(db: D1Database, userId: number, input: UpsertBudgetInput) {
  const { month, from, to } = parseMonth(input.month);
  const cat = await findCategoryById(db, userId, input.categoryId);
  if (!cat) throw new BusinessError(400, 'Vui lòng chọn hạng mục.');
  if (cat.kind !== 'expense') throw new BusinessError(400, 'Chỉ đặt ngân sách cho hạng mục chi.');
  if (cat.archived) throw new BusinessError(400, 'Hạng mục này đã ẩn.');

  const id = await upsertBudgetRow(db, userId, month, input.categoryId, input.amount, new Date().toISOString());
  const rows = await listBudgetsForMonth(db, userId, month, from, to);
  const row = rows.find((r) => r.id === id);
  if (!row) throw new BusinessError(404, 'Không tìm thấy ngân sách này.');

  const percent = Math.round((row.spent * 100) / row.amount);
  return {
    id: row.id,
    category: {
      id: row.categoryId,
      name: row.categoryName,
      color: row.categoryColor,
      icon: row.categoryIcon,
    },
    amount: row.amount,
    spent: row.spent,
    remaining: row.amount - row.spent,
    percent,
    status: budgetStatus(percent),
  };
}

export async function deleteBudget(db: D1Database, userId: number, id: number): Promise<void> {
  const existing = await findBudgetById(db, userId, id);
  if (!existing) throw new BusinessError(404, 'Không tìm thấy ngân sách này.');
  await deleteBudgetRow(db, userId, id);
}

export async function copyBudgets(db: D1Database, userId: number, monthParam: string): Promise<{ copied: number }> {
  const { month } = parseMonth(monthParam);
  const prev = previousMonth(month);
  const hasPrev = await hasBudgetsInMonth(db, userId, prev);
  if (!hasPrev) throw new BusinessError(400, 'Tháng trước chưa có ngân sách.');

  const copied = await copyBudgetsFromMonth(db, userId, prev, month, new Date().toISOString());
  return { copied };
}
