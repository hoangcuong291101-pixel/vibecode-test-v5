import type { CategoryColor, CategoryIcon } from './categories.schema';
import type { RecurrenceFrequency } from './recurring.schema';

export type RecurringRuleRow = {
  id: number;
  userId: number;
  type: 'income' | 'expense' | 'transfer';
  amount: number;
  walletId: number;
  walletName: string;
  walletArchived: number;
  toWalletId: number | null;
  toWalletName: string | null;
  toWalletArchived: number | null;
  categoryId: number | null;
  categoryName: string | null;
  categoryColor: CategoryColor | null;
  categoryIcon: CategoryIcon | null;
  categoryArchived: number | null;
  note: string;
  frequency: RecurrenceFrequency;
  startDate: string;
  endDate: string | null;
  nextDate: string;
  paused: number;
  createdCount: number;
  createdAt: string;
  updatedAt: string;
};

const SELECT_SQL = `
  SELECT
    r.id, r.user_id AS userId, r.type, r.amount,
    r.wallet_id AS walletId, w.name AS walletName, w.archived AS walletArchived,
    r.to_wallet_id AS toWalletId, tw.name AS toWalletName, tw.archived AS toWalletArchived,
    r.category_id AS categoryId, c.name AS categoryName, c.color AS categoryColor, c.icon AS categoryIcon, c.archived AS categoryArchived,
    r.note, r.frequency, r.start_date AS startDate, r.end_date AS endDate, r.next_date AS nextDate,
    r.paused, r.created_at AS createdAt, r.updated_at AS updatedAt,
    (SELECT COUNT(*) FROM transactions t WHERE t.recurring_id = r.id) AS createdCount
  FROM recurring_rules r
  JOIN wallets w ON w.id = r.wallet_id
  LEFT JOIN wallets tw ON tw.id = r.to_wallet_id
  LEFT JOIN categories c ON c.id = r.category_id
`;

export async function listRecurringRows(db: D1Database, userId: number): Promise<RecurringRuleRow[]> {
  const { results } = await db
    .prepare(`${SELECT_SQL} WHERE r.user_id = ?`)
    .bind(userId)
    .all<RecurringRuleRow>();
  return results;
}

export async function listDueRecurringRows(db: D1Database, userId: number, today: string): Promise<RecurringRuleRow[]> {
  const { results } = await db
    .prepare(
      `${SELECT_SQL}
       WHERE r.user_id = ? AND r.paused = 0 AND r.next_date <= ?
         AND (r.end_date IS NULL OR r.next_date <= r.end_date)`,
    )
    .bind(userId, today)
    .all<RecurringRuleRow>();
  return results;
}

export async function findRecurringRowById(db: D1Database, userId: number, id: number): Promise<RecurringRuleRow | null> {
  return db.prepare(`${SELECT_SQL} WHERE r.user_id = ? AND r.id = ?`).bind(userId, id).first<RecurringRuleRow>();
}

export async function countUserRecurring(db: D1Database, userId: number): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS cnt FROM recurring_rules WHERE user_id = ?').bind(userId).first<{ cnt: number }>();
  return row?.cnt ?? 0;
}

export async function insertRecurringRow(
  db: D1Database,
  data: {
    userId: number;
    type: 'income' | 'expense' | 'transfer';
    amount: number;
    walletId: number;
    toWalletId: number | null;
    categoryId: number | null;
    note: string;
    frequency: RecurrenceFrequency;
    startDate: string;
    endDate: string | null;
    nextDate: string;
    now: string;
  },
): Promise<number> {
  const res = await db
    .prepare(
      `INSERT INTO recurring_rules (
         user_id, type, amount, wallet_id, to_wallet_id, category_id, note,
         frequency, start_date, end_date, next_date, paused, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    )
    .bind(
      data.userId,
      data.type,
      data.amount,
      data.walletId,
      data.toWalletId,
      data.categoryId,
      data.note,
      data.frequency,
      data.startDate,
      data.endDate,
      data.nextDate,
      data.now,
      data.now,
    )
    .run();
  return res.meta.last_row_id;
}

export async function updateRecurringRow(
  db: D1Database,
  userId: number,
  id: number,
  data: {
    type: 'income' | 'expense' | 'transfer';
    amount: number;
    walletId: number;
    toWalletId: number | null;
    categoryId: number | null;
    note: string;
    frequency: RecurrenceFrequency;
    startDate: string;
    endDate: string | null;
    nextDate: string;
    paused: boolean;
    now: string;
  },
): Promise<void> {
  await db
    .prepare(
      `UPDATE recurring_rules
       SET type = ?, amount = ?, wallet_id = ?, to_wallet_id = ?, category_id = ?, note = ?,
           frequency = ?, start_date = ?, end_date = ?, next_date = ?, paused = ?, updated_at = ?
       WHERE user_id = ? AND id = ?`,
    )
    .bind(
      data.type,
      data.amount,
      data.walletId,
      data.toWalletId,
      data.categoryId,
      data.note,
      data.frequency,
      data.startDate,
      data.endDate,
      data.nextDate,
      data.paused ? 1 : 0,
      data.now,
      userId,
      id,
    )
    .run();
}

export async function deleteRecurringRow(db: D1Database, userId: number, id: number): Promise<void> {
  await db.prepare('DELETE FROM recurring_rules WHERE user_id = ? AND id = ?').bind(userId, id).run();
}
