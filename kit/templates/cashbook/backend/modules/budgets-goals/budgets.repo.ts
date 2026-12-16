import type { CategoryColor, CategoryIcon } from '../wallet-ledger/index';

export type BudgetRowWithSpent = {
  id: number;
  categoryId: number;
  categoryName: string;
  categoryColor: CategoryColor;
  categoryIcon: CategoryIcon;
  amount: number;
  spent: number;
};

export type UnbudgetedRow = {
  categoryId: number;
  categoryName: string;
  categoryColor: CategoryColor;
  categoryIcon: CategoryIcon;
  spent: number;
};

export async function listBudgetsForMonth(
  db: D1Database,
  userId: number,
  month: string,
  from: string,
  to: string,
): Promise<BudgetRowWithSpent[]> {
  const { results } = await db
    .prepare(
      `SELECT
         b.id,
         b.category_id AS categoryId,
         c.name AS categoryName,
         c.color AS categoryColor,
         c.icon AS categoryIcon,
         b.amount,
         COALESCE(SUM(CASE WHEN t.type = 'expense' AND t.date BETWEEN ? AND ? THEN t.amount ELSE 0 END), 0) AS spent
       FROM budgets b
       JOIN categories c ON c.id = b.category_id
       LEFT JOIN transactions t ON t.user_id = b.user_id AND t.category_id = b.category_id
       WHERE b.user_id = ? AND b.month = ?
       GROUP BY b.id`,
    )
    .bind(from, to, userId, month)
    .all<BudgetRowWithSpent>();
  return results;
}

export async function listUnbudgetedForMonth(
  db: D1Database,
  userId: number,
  month: string,
  from: string,
  to: string,
): Promise<UnbudgetedRow[]> {
  const { results } = await db
    .prepare(
      `SELECT
         c.id AS categoryId,
         c.name AS categoryName,
         c.color AS categoryColor,
         c.icon AS categoryIcon,
         SUM(t.amount) AS spent
       FROM transactions t
       JOIN categories c ON c.id = t.category_id
       WHERE t.user_id = ? AND t.type = 'expense' AND t.date BETWEEN ? AND ?
         AND NOT EXISTS (
           SELECT 1 FROM budgets b WHERE b.user_id = t.user_id AND b.month = ? AND b.category_id = t.category_id
         )
       GROUP BY c.id
       ORDER BY spent DESC`,
    )
    .bind(userId, from, to, month)
    .all<UnbudgetedRow>();
  return results;
}

export async function hasBudgetsInMonth(db: D1Database, userId: number, month: string): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 FROM budgets WHERE user_id = ? AND month = ? LIMIT 1')
    .bind(userId, month)
    .first();
  return Boolean(row);
}

export async function upsertBudgetRow(
  db: D1Database,
  userId: number,
  month: string,
  categoryId: number,
  amount: number,
  now: string,
): Promise<number> {
  await db
    .prepare(
      `INSERT INTO budgets (user_id, month, category_id, amount, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(user_id, month, category_id) DO UPDATE SET amount = excluded.amount, updated_at = excluded.updated_at`,
    )
    .bind(userId, month, categoryId, amount, now, now)
    .run();
  const row = await db
    .prepare('SELECT id FROM budgets WHERE user_id = ? AND month = ? AND category_id = ?')
    .bind(userId, month, categoryId)
    .first<{ id: number }>();
  return row!.id;
}

export async function findBudgetById(db: D1Database, userId: number, id: number): Promise<{ id: number; month: string; categoryId: number; amount: number } | null> {
  return db
    .prepare('SELECT id, month, category_id AS categoryId, amount FROM budgets WHERE user_id = ? AND id = ?')
    .bind(userId, id)
    .first<{ id: number; month: string; categoryId: number; amount: number }>();
}

export async function deleteBudgetRow(db: D1Database, userId: number, id: number): Promise<void> {
  await db.prepare('DELETE FROM budgets WHERE user_id = ? AND id = ?').bind(userId, id).run();
}

export async function copyBudgetsFromMonth(
  db: D1Database,
  userId: number,
  fromMonth: string,
  toMonth: string,
  now: string,
): Promise<number> {
  const res = await db
    .prepare(
      `INSERT INTO budgets (user_id, month, category_id, amount, created_at, updated_at)
       SELECT b.user_id, ?, b.category_id, b.amount, ?, ?
       FROM budgets b
       JOIN categories c ON c.id = b.category_id AND c.archived = 0
       WHERE b.user_id = ? AND b.month = ?
         AND NOT EXISTS (
           SELECT 1 FROM budgets b2 WHERE b2.user_id = b.user_id AND b2.month = ? AND b2.category_id = b.category_id
         )`,
    )
    .bind(toMonth, now, now, userId, fromMonth, toMonth)
    .run();
  return res.meta.changes ?? 0;
}
