import type { WalletColor } from '../../core/pure/money';
import type { WalletKind } from './wallets.schema';

export type WalletRecord = {
  id: number;
  userId: number;
  name: string;
  nameKey: string;
  kind: WalletKind;
  color: WalletColor;
  openingBalance: number;
  balance: number;
  archived: boolean;
  sortOrder: number;
  transactionCount: number;
  monthTransactionCount: number;
  createdAt: string;
  updatedAt: string;
};

type WalletRow = {
  id: number;
  user_id: number;
  name: string;
  name_key: string;
  kind: WalletKind;
  color: WalletColor;
  opening_balance: number;
  balance: number;
  archived: number;
  sort_order: number;
  transaction_count: number;
  month_transaction_count: number;
  created_at: string;
  updated_at: string;
};

const toWallet = (r: WalletRow): WalletRecord => ({
  id: r.id,
  userId: r.user_id,
  name: r.name,
  nameKey: r.name_key,
  kind: r.kind,
  color: r.color,
  openingBalance: r.opening_balance,
  balance: r.balance,
  archived: r.archived === 1,
  sortOrder: r.sort_order,
  transactionCount: r.transaction_count,
  monthTransactionCount: r.month_transaction_count,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listWalletsWithBalance(
  db: D1Database,
  userId: number,
  monthFrom: string,
  monthTo: string,
): Promise<WalletRecord[]> {
  const { results } = await db
    .prepare(
      `SELECT
         w.*,
         w.opening_balance + COALESCE(SUM(
           CASE
             WHEN t.wallet_id = w.id AND t.type IN ('income', 'debt_in') THEN t.amount
             WHEN t.wallet_id = w.id AND t.type IN ('expense', 'debt_out', 'transfer') THEN -t.amount
             WHEN t.to_wallet_id = w.id AND t.type = 'transfer' THEN t.amount
             ELSE 0
           END
         ), 0) AS balance,
         COUNT(t.id) AS transaction_count,
         COALESCE(SUM(CASE WHEN t.date BETWEEN ? AND ? THEN 1 ELSE 0 END), 0) AS month_transaction_count
       FROM wallets w
       LEFT JOIN transactions t
         ON t.user_id = w.user_id AND (t.wallet_id = w.id OR t.to_wallet_id = w.id)
       WHERE w.user_id = ?
       GROUP BY w.id
       ORDER BY w.archived ASC, w.sort_order ASC, w.id ASC`,
    )
    .bind(monthFrom, monthTo, userId)
    .all<WalletRow>();
  return results.map(toWallet);
}

export async function findWalletById(
  db: D1Database,
  userId: number,
  id: number,
  monthFrom = '2000-01-01',
  monthTo = '2099-12-31',
): Promise<WalletRecord | null> {
  const row = await db
    .prepare(
      `SELECT
         w.*,
         w.opening_balance + COALESCE(SUM(
           CASE
             WHEN t.wallet_id = w.id AND t.type IN ('income', 'debt_in') THEN t.amount
             WHEN t.wallet_id = w.id AND t.type IN ('expense', 'debt_out', 'transfer') THEN -t.amount
             WHEN t.to_wallet_id = w.id AND t.type = 'transfer' THEN t.amount
             ELSE 0
           END
         ), 0) AS balance,
         COUNT(t.id) AS transaction_count,
         COALESCE(SUM(CASE WHEN t.date BETWEEN ? AND ? THEN 1 ELSE 0 END), 0) AS month_transaction_count
       FROM wallets w
       LEFT JOIN transactions t
         ON t.user_id = w.user_id AND (t.wallet_id = w.id OR t.to_wallet_id = w.id)
       WHERE w.user_id = ? AND w.id = ?
       GROUP BY w.id`,
    )
    .bind(monthFrom, monthTo, userId, id)
    .first<WalletRow>();
  return row ? toWallet(row) : null;
}

export async function countUserWallets(db: D1Database, userId: number): Promise<number> {
  const row = await db
    .prepare("SELECT COUNT(*) AS cnt FROM wallets WHERE user_id = ? AND kind <> 'goal'")
    .bind(userId)
    .first<{ cnt: number }>();
  return row?.cnt ?? 0;
}

export async function findWalletColors(db: D1Database, userId: number): Promise<string[]> {
  const { results } = await db
    .prepare('SELECT color FROM wallets WHERE user_id = ? AND archived = 0')
    .bind(userId)
    .all<{ color: string }>();
  return results.map((r) => r.color);
}

export async function findWalletByNameKey(db: D1Database, userId: number, nameKey: string): Promise<{ id: number } | null> {
  return db.prepare('SELECT id FROM wallets WHERE user_id = ? AND name_key = ?').bind(userId, nameKey).first<{ id: number }>();
}

export async function insertWallet(
  db: D1Database,
  data: {
    userId: number;
    name: string;
    nameKey: string;
    kind: WalletKind;
    color: WalletColor;
    openingBalance: number;
    now: string;
  },
): Promise<number> {
  const res = await db
    .prepare(
      `INSERT INTO wallets (user_id, name, name_key, kind, color, opening_balance, archived, sort_order, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM wallets WHERE user_id = ?), ?, ?)`,
    )
    .bind(data.userId, data.name, data.nameKey, data.kind, data.color, data.openingBalance, data.userId, data.now, data.now)
    .run();
  return res.meta.last_row_id;
}

export async function updateWalletRow(
  db: D1Database,
  userId: number,
  id: number,
  patch: {
    name?: string;
    nameKey?: string;
    kind?: WalletKind;
    color?: WalletColor;
    openingBalance?: number;
    archived?: boolean;
    now: string;
  },
): Promise<void> {
  const sets: string[] = ['updated_at = ?'];
  const vals: unknown[] = [patch.now];
  if (patch.name !== undefined && patch.nameKey !== undefined) {
    sets.push('name = ?', 'name_key = ?');
    vals.push(patch.name, patch.nameKey);
  }
  if (patch.kind !== undefined) {
    sets.push('kind = ?');
    vals.push(patch.kind);
  }
  if (patch.color !== undefined) {
    sets.push('color = ?');
    vals.push(patch.color);
  }
  if (patch.openingBalance !== undefined) {
    sets.push('opening_balance = ?');
    vals.push(patch.openingBalance);
  }
  if (patch.archived !== undefined) {
    sets.push('archived = ?');
    vals.push(patch.archived ? 1 : 0);
  }
  vals.push(userId, id);
  await db.prepare(`UPDATE wallets SET ${sets.join(', ')} WHERE user_id = ? AND id = ?`).bind(...vals).run(); // sql-safe: SET lists fixed column names only, values are bound
}

export async function hasWalletTransactions(db: D1Database, userId: number, walletId: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 FROM transactions WHERE user_id = ? AND (wallet_id = ? OR to_wallet_id = ?) LIMIT 1')
    .bind(userId, walletId, walletId)
    .first();
  if (row) return true;
  const rec = await db
    .prepare('SELECT 1 FROM recurring_rules WHERE user_id = ? AND (wallet_id = ? OR to_wallet_id = ?) LIMIT 1')
    .bind(userId, walletId, walletId)
    .first();
  return Boolean(rec);
}

export async function deleteWalletRow(db: D1Database, userId: number, walletId: number): Promise<void> {
  await db.prepare('DELETE FROM wallets WHERE user_id = ? AND id = ?').bind(userId, walletId).run();
}
