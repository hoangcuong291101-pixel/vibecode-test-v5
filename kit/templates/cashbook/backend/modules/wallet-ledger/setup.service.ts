import { normalise } from '../../core/utils/text';

const DEFAULT_CATEGORIES: { kind: 'expense' | 'income'; name: string; color: string; icon: string }[] = [
  { kind: 'expense', name: 'Ăn uống', color: 'c3', icon: 'utensils' },
  { kind: 'expense', name: 'Đi lại', color: 'c1', icon: 'car' },
  { kind: 'expense', name: 'Nhà ở', color: 'c4', icon: 'house' },
  { kind: 'expense', name: 'Điện nước', color: 'c6', icon: 'zap' },
  { kind: 'expense', name: 'Mua sắm', color: 'c5', icon: 'shopping-bag' },
  { kind: 'expense', name: 'Sức khoẻ', color: 'c2', icon: 'heart-pulse' },
  { kind: 'expense', name: 'Giáo dục', color: 'c8', icon: 'graduation-cap' },
  { kind: 'expense', name: 'Giải trí', color: 'c7', icon: 'gamepad-2' },
  { kind: 'expense', name: 'Hiếu hỉ', color: 'c9', icon: 'gift' },
  { kind: 'expense', name: 'Nhập hàng', color: 'c10', icon: 'package' },
  { kind: 'expense', name: 'Khác', color: 'c10', icon: 'circle-ellipsis' },
  { kind: 'income', name: 'Lương', color: 'c2', icon: 'wallet' },
  { kind: 'income', name: 'Bán hàng', color: 'c1', icon: 'store' },
  { kind: 'income', name: 'Thưởng', color: 'c6', icon: 'gift' },
  { kind: 'income', name: 'Lãi tiết kiệm', color: 'c7', icon: 'piggy-bank' },
  { kind: 'income', name: 'Thu khác', color: 'c10', icon: 'circle-ellipsis' },
];

export async function ensureStarterData(db: D1Database, userId: number): Promise<void> {
  const existing = await db.prepare('SELECT 1 FROM cashbook_setup WHERE user_id = ?').bind(userId).first();
  if (existing) return;

  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [
    db
      .prepare('INSERT OR IGNORE INTO cashbook_setup (user_id, created_at) VALUES (?, ?)')
      .bind(userId, now),
    db
      .prepare(
        `INSERT OR IGNORE INTO wallets (user_id, name, name_key, kind, color, opening_balance, archived, sort_order, created_at, updated_at)
         VALUES (?, 'Tiền mặt', 'tien mat', 'cash', 'w6', 0, 0, 1, ?, ?)`,
      )
      .bind(userId, now, now),
  ];

  for (const cat of DEFAULT_CATEGORIES) {
    stmts.push(
      db
        .prepare(
          `INSERT OR IGNORE INTO categories (user_id, kind, name, name_key, color, icon, archived, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        )
        .bind(userId, cat.kind, cat.name, normalise(cat.name).trim(), cat.color, cat.icon, now, now),
    );
  }

  await db.batch(stmts);
}
