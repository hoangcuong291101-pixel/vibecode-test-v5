import { BusinessError } from '../../core/errors';
import {
  addDays,
  currentMonthVn,
  daysBetween,
  monthBuckets,
  parseMonth,
  parsePeriod,
  previousMonth,
  previousPeriod,
  todayVn,
} from '../wallet-ledger/index';
import { listWallets } from '../wallet-ledger/index';
import { getBudgetsMonth } from '../budgets-goals/index';
import { listTransactionsPage } from '../wallet-ledger/index';
import { listDebts } from '../debts/index';
import { listRecurring } from '../wallet-ledger/index';
import { listGoals } from '../budgets-goals/index';
import {
  hasAnyTransaction,
  listCategoryBreakdown,
  listDailyIncomeExpense,
  listTopExpenses,
  sumIncomeExpense,
} from './reports.repo';

export async function getOverviewReport(db: D1Database, userId: number) {
  const today = todayVn();
  const month = currentMonthVn();
  const curRange = parseMonth(month);
  const prevRange = parseMonth(previousMonth(month));
  const buckets = monthBuckets(month, 6);
  const next7 = addDays(today, 7);

  const [
    curTotals,
    prevTotals,
    walletsData,
    budgetsData,
    recentPage,
    debtsData,
    recurringData,
    goalsData,
    hasTx,
    series,
  ] = await Promise.all([
    sumIncomeExpense(db, userId, curRange.from, curRange.to),
    sumIncomeExpense(db, userId, prevRange.from, prevRange.to),
    listWallets(db, userId, false),
    getBudgetsMonth(db, userId, month),
    listTransactionsPage(db, userId, {}, 1, 8),
    listDebts(db, userId, { status: 'open' }),
    listRecurring(db, userId),
    listGoals(db, userId),
    hasAnyTransaction(db, userId),
    Promise.all(
      buckets.map(async (b) => {
        const s = await sumIncomeExpense(db, userId, b.from, b.to);
        return { month: b.month, label: b.label, income: s.income, expense: s.expense };
      }),
    ),
  ]);

  const budgetRemaining = budgetsData.items.length > 0 ? budgetsData.totals.remaining : null;
  const debtsDue = debtsData.items
    .filter((d) => d.status === 'overdue' || (d.dueDate !== null && d.dueDate <= next7))
    .slice(0, 5);
  const upcoming = recurringData.items
    .filter((r) => !r.paused && !r.ended && r.nextDate <= next7)
    .slice(0, 3);
  const goals = goalsData.items.filter((g) => !g.archived && (g.status === 'active' || g.status === 'overdue')).slice(0, 2);

  return {
    month,
    kpis: {
      balance: { value: walletsData.totalBalance, goalsBalance: walletsData.goalsBalance },
      income: { value: curTotals.income, previous: prevTotals.income },
      expense: { value: curTotals.expense, previous: prevTotals.expense },
      budgetRemaining,
    },
    series,
    wallets: walletsData.items.filter((w) => !w.archived),
    budgets: budgetsData.items.slice(0, 4),
    recent: recentPage.items,
    debtsDue,
    upcoming,
    goals,
    hasData: hasTx || walletsData.items.length > 1 || goalsData.items.length > 0 || debtsData.items.length > 0,
  };
}

export async function getSummaryReport(
  db: D1Database,
  userId: number,
  query: { month?: string; from?: string; to?: string; kind?: string },
) {
  const kind = (query.kind || 'expense') as 'income' | 'expense';
  if (kind !== 'income' && kind !== 'expense') {
    throw new BusinessError(400, 'Loại báo cáo không hợp lệ.');
  }

  const period = parsePeriod(query);
  const prev = previousPeriod(period);
  const endMonth = period.month ?? period.to.slice(0, 7);
  const buckets = monthBuckets(endMonth, 6);
  const today = todayVn();

  const [curTotals, prevTotals, dailyRows, breakdownRows, prevBreakdownRows, topRows, series] = await Promise.all([
    sumIncomeExpense(db, userId, period.from, period.to),
    sumIncomeExpense(db, userId, prev.from, prev.to),
    listDailyIncomeExpense(db, userId, period.from, period.to),
    listCategoryBreakdown(db, userId, kind, period.from, period.to),
    listCategoryBreakdown(db, userId, kind, prev.from, prev.to),
    listTopExpenses(db, userId, period.from, period.to, 5),
    Promise.all(
      buckets.map(async (b) => {
        const s = await sumIncomeExpense(db, userId, b.from, b.to);
        return { month: b.month, label: b.label, income: s.income, expense: s.expense };
      }),
    ),
  ]);

  let elapsedDays = daysBetween(period.from, period.to) + 1;
  if (period.mode === 'month' && period.month === currentMonthVn()) {
    elapsedDays = Math.max(1, daysBetween(period.from, today) + 1);
  }
  const prevDays = Math.max(1, daysBetween(prev.from, prev.to) + 1);
  const avgDailyExpense = Math.round(curTotals.expense / Math.max(1, elapsedDays));
  const prevAvgDailyExpense = Math.round(prevTotals.expense / prevDays);

  const dailyMap = new Map(dailyRows.map((d) => [d.date, d]));
  const totalDays = daysBetween(period.from, period.to) + 1;
  const daily: { date: string; label: string; income: number; expense: number }[] = [];
  for (let i = 0; i < totalDays; i++) {
    const d = addDays(period.from, i);
    const row = dailyMap.get(d);
    daily.push({
      date: d,
      label: `${d.slice(8, 10)}/${d.slice(5, 7)}`,
      income: row?.income ?? 0,
      expense: row?.expense ?? 0,
    });
  }

  const prevCatMap = new Map(prevBreakdownRows.map((r) => [r.categoryId, r.amount]));
  const totalKind = breakdownRows.reduce((acc, r) => acc + r.amount, 0);
  const breakdown = breakdownRows.map((r) => ({
    category: {
      id: r.categoryId,
      name: r.categoryName,
      color: r.categoryColor,
      icon: r.categoryIcon,
    },
    amount: r.amount,
    percent: totalKind > 0 ? Math.round((r.amount * 100) / totalKind) : 0,
    count: r.count,
    previous: prevCatMap.get(r.categoryId) ?? 0,
  }));

  return {
    period,
    kpis: {
      income: { value: curTotals.income, previous: prevTotals.income },
      expense: { value: curTotals.expense, previous: prevTotals.expense },
      net: { value: curTotals.income - curTotals.expense, previous: prevTotals.income - prevTotals.expense },
      avgDailyExpense: { value: avgDailyExpense, previous: prevAvgDailyExpense },
    },
    series,
    daily,
    breakdown,
    totalBreakdown: totalKind,
    top: topRows,
  };
}
