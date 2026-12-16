export type CategoryRecord = {
  id: number;
  workspaceId: number;
  name: string;
  productCount: number;
  createdAt: string;
  updatedAt: string;
};

export async function listCategories(db: D1Database, workspaceId: number): Promise<CategoryRecord[]> {
  const rows = await db
    .prepare(
      `SELECT c.id, c.workspace_id, c.name, c.created_at, c.updated_at,
              (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
       FROM categories c
       WHERE c.workspace_id = ?
       ORDER BY c.name COLLATE NOCASE ASC`,
    )
    .bind(workspaceId)
    .all<{
      id: number;
      workspace_id: number;
      name: string;
      created_at: string;
      updated_at: string;
      product_count: number;
    }>();
  return rows.results.map((r) => ({
    id: r.id,
    workspaceId: r.workspace_id,
    name: r.name,
    productCount: Number(r.product_count),
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  }));
}

export async function findCategoryById(db: D1Database, workspaceId: number, id: number): Promise<CategoryRecord | null> {
  const row = await db
    .prepare(
      `SELECT c.id, c.workspace_id, c.name, c.created_at, c.updated_at,
              (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id) AS product_count
       FROM categories c WHERE c.workspace_id = ? AND c.id = ?`,
    )
    .bind(workspaceId, id)
    .first<{
      id: number;
      workspace_id: number;
      name: string;
      created_at: string;
      updated_at: string;
      product_count: number;
    }>();
  if (!row) return null;
  return {
    id: row.id,
    workspaceId: row.workspace_id,
    name: row.name,
    productCount: Number(row.product_count),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function insertCategory(
  db: D1Database,
  workspaceId: number,
  name: string,
  now: string,
): Promise<number | null> {
  try {
    const res = await db
      .prepare('INSERT INTO categories (workspace_id, name, created_at, updated_at) VALUES (?, ?, ?, ?)')
      .bind(workspaceId, name, now, now)
      .run();
    return Number(res.meta.last_row_id);
  } catch (err) {
    if (err instanceof Error && err.message.includes('UNIQUE')) return null;
    throw err;
  }
}

export async function updateCategory(
  db: D1Database,
  workspaceId: number,
  id: number,
  name: string,
  now: string,
): Promise<boolean> {
  try {
    await db
      .prepare('UPDATE categories SET name = ?, updated_at = ? WHERE workspace_id = ? AND id = ?')
      .bind(name, now, workspaceId, id)
      .run();
    return true;
  } catch (err) {
    if (err instanceof Error && err.message.includes('UNIQUE')) return false;
    throw err;
  }
}

export async function deleteCategory(db: D1Database, workspaceId: number, id: number): Promise<void> {
  await db.prepare('DELETE FROM categories WHERE workspace_id = ? AND id = ?').bind(workspaceId, id).run();
}
