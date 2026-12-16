import type { CategoryColor, CategoryIcon } from '../wallet-ledger/index';

export async function sumIncomeExpense(
  db: D1Database,
  userId: number,
  from: string,
  to: string,
): Promise<{ income: number; expense: number }> {
  const row = await db
    .prepare(
      `SELECT
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
       FROM transactions
       WHERE user_id = ? AND type IN ('income', 'expense') AND date BETWEEN ? AND ?`,
    )
    .bind(userId, from, to)
    .first<{ income: number; expense: number }>();
  return { income: row?.income ?? 0, expense: row?.expense ?? 0 };
}

export async function listDailyIncomeExpense(
  db: D1Database,
  userId: number,
  from: string,
  to: string,
): Promise<{ date: string; income: number; expense: number }[]> {
  const { results } = await db
    .prepare(
      `SELECT
         date,
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
       FROM transactions
       WHERE user_id = ? AND type IN ('income', 'expense') AND date BETWEEN ? AND ?
       GROUP BY date
       ORDER BY date ASC`,
    )
    .bind(userId, from, to)
    .all<{ date: string; income: number; expense: number }>();
  return results;
}

export async function listCategoryBreakdown(
  db: D1Database,
  userId: number,
  kind: 'income' | 'expense',
  from: string,
  to: string,
) {
  const { results } = await db
    .prepare(
      `SELECT
         c.id AS categoryId,
         c.name AS categoryName,
         c.color AS categoryColor,
         c.icon AS categoryIcon,
         SUM(t.amount) AS amount,
         COUNT(t.id) AS count
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = ? AND t.type = ? AND t.date BETWEEN ? AND ?
       GROUP BY c.id
       ORDER BY amount DESC`,
    )
    .bind(userId, kind, from, to)
    .all<{
      categoryId: number;
      categoryName: string;
      categoryColor: CategoryColor;
      categoryIcon: CategoryIcon;
      amount: number;
      count: number;
    }>();
  return results;
}

export async function listTopExpenses(
  db: D1Database,
  userId: number,
  from: string,
  to: string,
  limit = 5,
) {
  const { results } = await db
    .prepare(
      `SELECT
         t.id, t.amount, t.date, t.note,
         w.name AS walletName,
         c.name AS categoryName, c.color AS categoryColor, c.icon AS categoryIcon
       FROM transactions t
       JOIN wallets w ON w.id = t.wallet_id
       JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = ? AND t.type = 'expense' AND t.date BETWEEN ? AND ?
       ORDER BY t.amount DESC, t.date DESC
       LIMIT ?`,
    )
    .bind(userId, from, to, limit)
    .all<{
      id: number;
      amount: number;
      date: string;
      note: string;
      walletName: string;
      categoryName: string;
      categoryColor: CategoryColor;
      categoryIcon: CategoryIcon;
    }>();
  return results;
}

export async function hasAnyTransaction(db: D1Database, userId: number): Promise<boolean> {
  const row = await db.prepare('SELECT 1 FROM transactions WHERE user_id = ? LIMIT 1').bind(userId).first();
  return Boolean(row);
}
