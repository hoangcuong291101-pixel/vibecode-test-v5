import type { DebtKind } from './debts.schema';

export type DebtRow = {
  id: number;
  userId: number;
  kind: DebtKind;
  counterparty: string;
  counterpartyKey: string;
  principal: number;
  startDate: string;
  dueDate: string | null;
  note: string;
  createdAt: string;
  updatedAt: string;
  paid: number;
  openingWalletId: number | null;
  openingWalletName: string | null;
};

export type DebtPaymentRow = {
  id: number;
  amount: number;
  date: string;
  walletId: number;
  walletName: string;
  note: string;
};

const DEBT_SELECT = `
  SELECT
    d.id, d.user_id AS userId, d.kind, d.counterparty, d.counterparty_key AS counterpartyKey,
    d.principal, d.start_date AS startDate, d.due_date AS dueDate, d.note,
    d.created_at AS createdAt, d.updated_at AS updatedAt,
    COALESCE((
      SELECT SUM(t.amount) FROM transactions t
      WHERE t.debt_id = d.id AND t.user_id = d.user_id
        AND ((d.kind = 'lend' AND t.type = 'debt_in') OR (d.kind = 'borrow' AND t.type = 'debt_out'))
    ), 0) AS paid,
    (
      SELECT t.wallet_id FROM transactions t
      WHERE t.debt_id = d.id AND t.user_id = d.user_id
        AND ((d.kind = 'lend' AND t.type = 'debt_out') OR (d.kind = 'borrow' AND t.type = 'debt_in'))
      ORDER BY t.id ASC LIMIT 1
    ) AS openingWalletId,
    (
      SELECT w.name FROM transactions t
      JOIN wallets w ON w.id = t.wallet_id
      WHERE t.debt_id = d.id AND t.user_id = d.user_id
        AND ((d.kind = 'lend' AND t.type = 'debt_out') OR (d.kind = 'borrow' AND t.type = 'debt_in'))
      ORDER BY t.id ASC LIMIT 1
    ) AS openingWalletName
  FROM debts d
`;

export async function listDebtRows(db: D1Database, userId: number): Promise<DebtRow[]> {
  const { results } = await db
    .prepare(`${DEBT_SELECT} WHERE d.user_id = ?`)
    .bind(userId)
    .all<DebtRow>();
  return results;
}

export async function findDebtRowById(db: D1Database, userId: number, id: number): Promise<DebtRow | null> {
  return db.prepare(`${DEBT_SELECT} WHERE d.user_id = ? AND d.id = ?`).bind(userId, id).first<DebtRow>();
}

export async function countUserDebts(db: D1Database, userId: number): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS cnt FROM debts WHERE user_id = ?').bind(userId).first<{ cnt: number }>();
  return row?.cnt ?? 0;
}

export async function listDebtPayments(db: D1Database, userId: number, debtId: number, kind: DebtKind): Promise<DebtPaymentRow[]> {
  const repayType = kind === 'lend' ? 'debt_in' : 'debt_out';
  const { results } = await db
    .prepare(
      `SELECT t.id, t.amount, t.date, t.wallet_id AS walletId, w.name AS walletName, t.note
       FROM transactions t
       JOIN wallets w ON w.id = t.wallet_id
       WHERE t.user_id = ? AND t.debt_id = ? AND t.type = ?
       ORDER BY t.date DESC, t.id DESC`,
    )
    .bind(userId, debtId, repayType)
    .all<DebtPaymentRow>();
  return results;
}

export async function findDebtPayment(
  db: D1Database,
  userId: number,
  debtId: number,
  txId: number,
  kind: DebtKind,
): Promise<{ id: number } | null> {
  const repayType = kind === 'lend' ? 'debt_in' : 'debt_out';
  return db
    .prepare('SELECT id FROM transactions WHERE user_id = ? AND debt_id = ? AND id = ? AND type = ?')
    .bind(userId, debtId, txId, repayType)
    .first<{ id: number }>();
}

export async function insertDebtRow(
  db: D1Database,
  data: {
    userId: number;
    kind: DebtKind;
    counterparty: string;
    counterpartyKey: string;
    principal: number;
    startDate: string;
    dueDate: string | null;
    note: string;
    now: string;
  },
): Promise<number> {
  const res = await db
    .prepare(
      `INSERT INTO debts (user_id, kind, counterparty, counterparty_key, principal, start_date, due_date, note, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      data.userId,
      data.kind,
      data.counterparty,
      data.counterpartyKey,
      data.principal,
      data.startDate,
      data.dueDate,
      data.note,
      data.now,
      data.now,
    )
    .run();
  return res.meta.last_row_id;
}

export async function updateDebtRow(
  db: D1Database,
  userId: number,
  id: number,
  patch: {
    counterparty?: string;
    counterpartyKey?: string;
    principal?: number;
    dueDate?: string | null;
    note?: string;
    now: string;
  },
): Promise<void> {
  const sets: string[] = ['updated_at = ?'];
  const vals: unknown[] = [patch.now];
  if (patch.counterparty !== undefined && patch.counterpartyKey !== undefined) {
    sets.push('counterparty = ?', 'counterparty_key = ?');
    vals.push(patch.counterparty, patch.counterpartyKey);
  }
  if (patch.principal !== undefined) {
    sets.push('principal = ?');
    vals.push(patch.principal);
  }
  if (patch.dueDate !== undefined) {
    sets.push('due_date = ?');
    vals.push(patch.dueDate);
  }
  if (patch.note !== undefined) {
    sets.push('note = ?');
    vals.push(patch.note);
  }
  vals.push(userId, id);
  await db.prepare(`UPDATE debts SET ${sets.join(', ')} WHERE user_id = ? AND id = ?`).bind(...vals).run(); // sql-safe: SET lists fixed column names only, values are bound
}

export async function updateOpeningDebtTxAmount(
  db: D1Database,
  userId: number,
  debtId: number,
  kind: DebtKind,
  principal: number,
  now: string,
): Promise<void> {
  const openType = kind === 'lend' ? 'debt_out' : 'debt_in';
  await db
    .prepare('UPDATE transactions SET amount = ?, updated_at = ? WHERE user_id = ? AND debt_id = ? AND type = ?')
    .bind(principal, now, userId, debtId, openType)
    .run();
}

export async function deleteDebtAndTransactions(db: D1Database, userId: number, id: number): Promise<void> {
  await db.batch([
    db.prepare('DELETE FROM transactions WHERE user_id = ? AND debt_id = ?').bind(userId, id),
    db.prepare('DELETE FROM debts WHERE user_id = ? AND id = ?').bind(userId, id),
  ]);
}
