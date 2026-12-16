import type { CategoryColor, CategoryIcon } from './categories.schema';

export type TransactionType = 'income' | 'expense' | 'transfer' | 'debt_in' | 'debt_out';

export type TransactionDto = {
  id: number;
  type: TransactionType;
  amount: number;
  date: string;
  note: string;
  wallet: { id: number; name: string };
  toWallet: { id: number; name: string } | null;
  category: { id: number; name: string; color: CategoryColor; icon: CategoryIcon } | null;
  debtId: number | null;
  recurringId: number | null;
  createdAt: string;
  updatedAt: string;
};

type TxRow = {
  id: number;
  type: TransactionType;
  amount: number;
  date: string;
  note: string;
  wallet_id: number;
  wallet_name: string;
  to_wallet_id: number | null;
  to_wallet_name: string | null;
  category_id: number | null;
  category_name: string | null;
  category_color: CategoryColor | null;
  category_icon: CategoryIcon | null;
  debt_id: number | null;
  recurring_id: number | null;
  created_at: string;
  updated_at: string;
};

const toDto = (r: TxRow): TransactionDto => ({
  id: r.id,
  type: r.type,
  amount: r.amount,
  date: r.date,
  note: r.note,
  wallet: { id: r.wallet_id, name: r.wallet_name },
  toWallet: r.to_wallet_id && r.to_wallet_name ? { id: r.to_wallet_id, name: r.to_wallet_name } : null,
  category:
    r.category_id && r.category_name && r.category_color && r.category_icon
      ? { id: r.category_id, name: r.category_name, color: r.category_color, icon: r.category_icon }
      : null,
  debtId: r.debt_id,
  recurringId: r.recurring_id,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export type TxFilter = {
  from?: string;
  to?: string;
  type?: string;
  walletId?: number;
  categoryId?: number;
  qNorm?: string;
};

function buildWhere(userId: number, filter: TxFilter): { where: string; params: unknown[] } {
  const conds: string[] = ['t.user_id = ?'];
  const params: unknown[] = [userId];

  if (filter.from) {
    conds.push('t.date >= ?');
    params.push(filter.from);
  }
  if (filter.to) {
    conds.push('t.date <= ?');
    params.push(filter.to);
  }
  if (filter.type && filter.type !== 'all') {
    if (filter.type === 'debt') {
      conds.push("t.type IN ('debt_in', 'debt_out')");
    } else {
      conds.push('t.type = ?');
      params.push(filter.type);
    }
  }
  if (filter.walletId) {
    conds.push('(t.wallet_id = ? OR t.to_wallet_id = ?)');
    params.push(filter.walletId, filter.walletId);
  }
  if (filter.categoryId) {
    conds.push('t.category_id = ?');
    params.push(filter.categoryId);
  }
  if (filter.qNorm) {
    conds.push('instr(t.search_text, ?) > 0');
    params.push(filter.qNorm);
  }

  return { where: conds.join(' AND '), params };
}

const SELECT_SQL = `
  SELECT
    t.id, t.type, t.amount, t.date, t.note,
    t.wallet_id, w.name AS wallet_name,
    t.to_wallet_id, tw.name AS to_wallet_name,
    t.category_id, c.name AS category_name, c.color AS category_color, c.icon AS category_icon,
    t.debt_id, t.recurring_id, t.created_at, t.updated_at
  FROM transactions t
  JOIN wallets w ON w.id = t.wallet_id
  LEFT JOIN wallets tw ON tw.id = t.to_wallet_id
  LEFT JOIN categories c ON c.id = t.category_id
`;

export async function listTransactionsPage(
  db: D1Database,
  userId: number,
  filter: TxFilter,
  page: number,
  pageSize: number,
): Promise<{ items: TransactionDto[]; total: number; totals: { income: number; expense: number; net: number } }> {
  const { where, params } = buildWhere(userId, filter);
  const agg = await db
    .prepare(
      `SELECT
         COUNT(*) AS total,
         COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0) AS income,
         COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0) AS expense
       FROM transactions t
       WHERE ${where}`,
    )
    .bind(...params)
    .first<{ total: number; income: number; expense: number }>();

  const total = agg?.total ?? 0;
  const income = agg?.income ?? 0;
  const expense = agg?.expense ?? 0;

  const offset = (page - 1) * pageSize;
  const { results } = await db
    .prepare(`${SELECT_SQL} WHERE ${where} ORDER BY t.date DESC, t.id DESC LIMIT ? OFFSET ?`)
    .bind(...params, pageSize, offset)
    .all<TxRow>();

  return {
    items: results.map(toDto),
    total,
    totals: { income, expense, net: income - expense },
  };
}

export async function listTransactionsForExport(
  db: D1Database,
  userId: number,
  filter: TxFilter,
  limit = 10001,
): Promise<TransactionDto[]> {
  const { where, params } = buildWhere(userId, filter);
  const { results } = await db
    .prepare(`${SELECT_SQL} WHERE ${where} ORDER BY t.date DESC, t.id DESC LIMIT ?`)
    .bind(...params, limit)
    .all<TxRow>();
  return results.map(toDto);
}

export async function findTransactionById(db: D1Database, userId: number, id: number): Promise<TransactionDto | null> {
  const row = await db
    .prepare(`${SELECT_SQL} WHERE t.user_id = ? AND t.id = ?`)
    .bind(userId, id)
    .first<TxRow>();
  return row ? toDto(row) : null;
}

export async function insertTransactionRow(
  db: D1Database,
  data: {
    userId: number;
    type: TransactionType;
    amount: number;
    walletId: number;
    toWalletId: number | null;
    categoryId: number | null;
    debtId?: number | null;
    recurringId?: number | null;
    date: string;
    note: string;
    searchText: string;
    now: string;
  },
): Promise<number> {
  const res = await db
    .prepare(
      `INSERT INTO transactions (
         user_id, type, amount, wallet_id, to_wallet_id, category_id, debt_id, recurring_id,
         date, note, search_text, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      data.userId,
      data.type,
      data.amount,
      data.walletId,
      data.toWalletId,
      data.categoryId,
      data.debtId ?? null,
      data.recurringId ?? null,
      data.date,
      data.note,
      data.searchText,
      data.now,
      data.now,
    )
    .run();
  return res.meta.last_row_id;
}

export async function updateTransactionRow(
  db: D1Database,
  userId: number,
  id: number,
  data: {
    type: TransactionType;
    amount: number;
    walletId: number;
    toWalletId: number | null;
    categoryId: number | null;
    date: string;
    note: string;
    searchText: string;
    now: string;
  },
): Promise<void> {
  await db
    .prepare(
      `UPDATE transactions
       SET type = ?, amount = ?, wallet_id = ?, to_wallet_id = ?, category_id = ?, date = ?, note = ?, search_text = ?, updated_at = ?
       WHERE user_id = ? AND id = ?`,
    )
    .bind(
      data.type,
      data.amount,
      data.walletId,
      data.toWalletId,
      data.categoryId,
      data.date,
      data.note,
      data.searchText,
      data.now,
      userId,
      id,
    )
    .run();
}

export async function deleteTransactionRow(db: D1Database, userId: number, id: number): Promise<void> {
  await db.prepare('DELETE FROM transactions WHERE user_id = ? AND id = ?').bind(userId, id).run();
}
