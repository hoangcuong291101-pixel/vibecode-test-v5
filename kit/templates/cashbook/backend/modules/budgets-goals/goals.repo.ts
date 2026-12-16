import type { GoalIcon } from './goals.schema';
import type { WalletColor } from '../../core/pure/money';

export type GoalRow = {
  id: number;
  userId: number;
  walletId: number;
  name: string;
  nameKey: string;
  targetAmount: number;
  targetDate: string | null;
  color: WalletColor;
  icon: GoalIcon;
  achievedAt: string | null;
  archived: number;
  saved: number;
  createdAt: string;
  updatedAt: string;
};

const GOAL_SELECT = `
  SELECT
    g.id, g.user_id AS userId, g.wallet_id AS walletId, g.name, g.name_key AS nameKey,
    g.target_amount AS targetAmount, g.target_date AS targetDate,
    g.color, g.icon, g.achieved_at AS achievedAt, g.archived,
    g.created_at AS createdAt, g.updated_at AS updatedAt,
    COALESCE((
      SELECT SUM(
        CASE
          WHEN t.to_wallet_id = g.wallet_id AND t.type = 'transfer' THEN t.amount
          WHEN t.wallet_id = g.wallet_id AND t.type = 'transfer' THEN -t.amount
          ELSE 0
        END
      )
      FROM transactions t
      WHERE t.user_id = g.user_id AND (t.wallet_id = g.wallet_id OR t.to_wallet_id = g.wallet_id)
    ), 0) AS saved
  FROM goals g
`;

export async function listGoalRows(db: D1Database, userId: number): Promise<GoalRow[]> {
  const { results } = await db.prepare(`${GOAL_SELECT} WHERE g.user_id = ?`).bind(userId).all<GoalRow>();
  return results;
}

export async function findGoalRowById(db: D1Database, userId: number, id: number): Promise<GoalRow | null> {
  return db.prepare(`${GOAL_SELECT} WHERE g.user_id = ? AND g.id = ?`).bind(userId, id).first<GoalRow>();
}

export async function countUserGoals(db: D1Database, userId: number): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS cnt FROM goals WHERE user_id = ?').bind(userId).first<{ cnt: number }>();
  return row?.cnt ?? 0;
}

export async function listGoalHistoryRows(db: D1Database, userId: number, goalWalletId: number) {
  const { results } = await db
    .prepare(
      `SELECT
         t.id, t.date, t.amount, t.note,
         CASE WHEN t.to_wallet_id = ? THEN 'in' ELSE 'out' END AS direction,
         CASE WHEN t.to_wallet_id = ? THEN t.wallet_id ELSE t.to_wallet_id END AS otherWalletId,
         w.name AS otherWalletName
       FROM transactions t
       JOIN wallets w ON w.id = (CASE WHEN t.to_wallet_id = ? THEN t.wallet_id ELSE t.to_wallet_id END)
       WHERE t.user_id = ? AND t.type = 'transfer' AND (t.wallet_id = ? OR t.to_wallet_id = ?)
       ORDER BY t.date DESC, t.id DESC`,
    )
    .bind(goalWalletId, goalWalletId, goalWalletId, userId, goalWalletId, goalWalletId)
    .all<{
      id: number;
      date: string;
      amount: number;
      note: string;
      direction: 'in' | 'out';
      otherWalletId: number;
      otherWalletName: string;
    }>();
  return results;
}
