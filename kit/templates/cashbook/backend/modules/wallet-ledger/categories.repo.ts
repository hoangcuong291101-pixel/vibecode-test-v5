import type { CategoryColor, CategoryIcon, CategoryKind } from './categories.schema';

export type CategoryRecord = {
  id: number;
  userId: number;
  kind: CategoryKind;
  name: string;
  nameKey: string;
  color: CategoryColor;
  icon: CategoryIcon;
  archived: boolean;
  transactionCount: number;
  createdAt: string;
  updatedAt: string;
};

type CategoryRow = {
  id: number;
  user_id: number;
  kind: CategoryKind;
  name: string;
  name_key: string;
  color: CategoryColor;
  icon: CategoryIcon;
  archived: number;
  transaction_count: number;
  created_at: string;
  updated_at: string;
};

const toCategory = (r: CategoryRow): CategoryRecord => ({
  id: r.id,
  userId: r.user_id,
  kind: r.kind,
  name: r.name,
  nameKey: r.name_key,
  color: r.color,
  icon: r.icon,
  archived: r.archived === 1,
  transactionCount: r.transaction_count,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listCategoryRows(
  db: D1Database,
  userId: number,
  kind?: CategoryKind,
): Promise<CategoryRecord[]> {
  const sql = kind
    ? `SELECT c.*, COUNT(t.id) AS transaction_count
       FROM categories c
       LEFT JOIN transactions t ON t.user_id = c.user_id AND t.category_id = c.id
       WHERE c.user_id = ? AND c.kind = ?
       GROUP BY c.id`
    : `SELECT c.*, COUNT(t.id) AS transaction_count
       FROM categories c
       LEFT JOIN transactions t ON t.user_id = c.user_id AND t.category_id = c.id
       WHERE c.user_id = ?
       GROUP BY c.id`;
  const stmt = kind ? db.prepare(sql).bind(userId, kind) : db.prepare(sql).bind(userId);
  const { results } = await stmt.all<CategoryRow>();
  return results.map(toCategory).sort((a, b) => {
    if (a.kind !== b.kind) return a.kind.localeCompare(b.kind);
    if (a.archived !== b.archived) return Number(a.archived) - Number(b.archived);
    return a.name.localeCompare(b.name, 'vi');
  });
}

export async function findCategoryById(db: D1Database, userId: number, id: number): Promise<CategoryRecord | null> {
  const row = await db
    .prepare(
      `SELECT c.*, COUNT(t.id) AS transaction_count
       FROM categories c
       LEFT JOIN transactions t ON t.user_id = c.user_id AND t.category_id = c.id
       WHERE c.user_id = ? AND c.id = ?
       GROUP BY c.id`,
    )
    .bind(userId, id)
    .first<CategoryRow>();
  return row ? toCategory(row) : null;
}

export async function findCategoryByNameKey(
  db: D1Database,
  userId: number,
  kind: CategoryKind,
  nameKey: string,
): Promise<{ id: number } | null> {
  return db
    .prepare('SELECT id FROM categories WHERE user_id = ? AND kind = ? AND name_key = ?')
    .bind(userId, kind, nameKey)
    .first<{ id: number }>();
}

export async function countUserCategories(db: D1Database, userId: number): Promise<number> {
  const row = await db.prepare('SELECT COUNT(*) AS cnt FROM categories WHERE user_id = ?').bind(userId).first<{ cnt: number }>();
  return row?.cnt ?? 0;
}

export async function insertCategory(
  db: D1Database,
  data: {
    userId: number;
    kind: CategoryKind;
    name: string;
    nameKey: string;
    color: CategoryColor;
    icon: CategoryIcon;
    now: string;
  },
): Promise<number> {
  const res = await db
    .prepare(
      `INSERT INTO categories (user_id, kind, name, name_key, color, icon, archived, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?)`,
    )
    .bind(data.userId, data.kind, data.name, data.nameKey, data.color, data.icon, data.now, data.now)
    .run();
  return res.meta.last_row_id;
}

export async function updateCategoryRow(
  db: D1Database,
  userId: number,
  id: number,
  patch: {
    name?: string;
    nameKey?: string;
    color?: CategoryColor;
    icon?: CategoryIcon;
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
  if (patch.color !== undefined) {
    sets.push('color = ?');
    vals.push(patch.color);
  }
  if (patch.icon !== undefined) {
    sets.push('icon = ?');
    vals.push(patch.icon);
  }
  if (patch.archived !== undefined) {
    sets.push('archived = ?');
    vals.push(patch.archived ? 1 : 0);
  }
  vals.push(userId, id);
  await db.prepare(`UPDATE categories SET ${sets.join(', ')} WHERE user_id = ? AND id = ?`).bind(...vals).run(); // sql-safe: SET lists fixed column names only, values are bound
}

export async function isCategoryUsed(db: D1Database, userId: number, categoryId: number): Promise<boolean> {
  const tx = await db.prepare('SELECT 1 FROM transactions WHERE user_id = ? AND category_id = ? LIMIT 1').bind(userId, categoryId).first();
  if (tx) return true;
  const b = await db.prepare('SELECT 1 FROM budgets WHERE user_id = ? AND category_id = ? LIMIT 1').bind(userId, categoryId).first();
  if (b) return true;
  const r = await db.prepare('SELECT 1 FROM recurring_rules WHERE user_id = ? AND category_id = ? LIMIT 1').bind(userId, categoryId).first();
  return Boolean(r);
}

export async function deleteCategoryRow(db: D1Database, userId: number, id: number): Promise<void> {
  await db.prepare('DELETE FROM categories WHERE user_id = ? AND id = ?').bind(userId, id).run();
}
