export type ProductRecord = {
  id: number;
  workspaceId: number;
  sku: string;
  name: string;
  unit: string;
  categoryId: number | null;
  categoryName: string | null;
  salePrice: number;
  costPrice: number;
  lowStockThreshold: number;
  stockQty: number;
  active: boolean;
  note: string;
  createdAt: string;
  updatedAt: string;
};

type ProductRow = {
  id: number;
  workspace_id: number;
  sku: string;
  name: string;
  unit: string;
  category_id: number | null;
  category_name: string | null;
  sale_price: number;
  cost_price: number;
  low_stock_threshold: number;
  stock_qty: number;
  active: number;
  note: string;
  created_at: string;
  updated_at: string;
};

const toProduct = (r: ProductRow): ProductRecord => ({
  id: r.id,
  workspaceId: r.workspace_id,
  sku: r.sku,
  name: r.name,
  unit: r.unit,
  categoryId: r.category_id,
  categoryName: r.category_name,
  salePrice: r.sale_price,
  costPrice: r.cost_price,
  lowStockThreshold: r.low_stock_threshold,
  stockQty: r.stock_qty,
  active: r.active === 1,
  note: r.note,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export type ProductListFilter = {
  q: string;
  categoryId?: number;
  active?: 'active' | 'inactive' | 'all';
  stock?: 'low' | 'out' | 'all';
  page: number;
  pageSize: number;
};

export async function listProducts(
  db: D1Database,
  workspaceId: number,
  filter: ProductListFilter,
): Promise<{ items: ProductRecord[]; total: number; totalStockValue: number }> {
  const conds: string[] = ['p.workspace_id = ?'];
  const binds: unknown[] = [workspaceId];

  if (filter.q) {
    conds.push('instr(p.search_text, ?) > 0');
    binds.push(filter.q);
  }
  if (filter.categoryId !== undefined) {
    conds.push('p.category_id = ?');
    binds.push(filter.categoryId);
  }
  if (filter.active === 'active') {
    conds.push('p.active = 1');
  } else if (filter.active === 'inactive') {
    conds.push('p.active = 0');
  }
  if (filter.stock === 'out') {
    conds.push('p.stock_qty = 0');
  } else if (filter.stock === 'low') {
    conds.push('p.low_stock_threshold > 0 AND p.stock_qty <= p.low_stock_threshold');
  }

  const where = conds.join(' AND ');
  const countRow = await db
    .prepare(
      `SELECT COUNT(*) AS cnt, COALESCE(SUM(p.stock_qty * p.cost_price), 0) AS total_val
       FROM products p WHERE ${where}`,
    )
    .bind(...binds)
    .first<{ cnt: number; total_val: number }>();

  const offset = (filter.page - 1) * filter.pageSize;
  const rows = await db
    .prepare(
      `SELECT p.*, c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE ${where}
       ORDER BY p.id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...binds, filter.pageSize, offset)
    .all<ProductRow>();

  return {
    items: rows.results.map(toProduct),
    total: Number(countRow?.cnt ?? 0),
    totalStockValue: Number(countRow?.total_val ?? 0),
  };
}

export async function findProductById(db: D1Database, workspaceId: number, id: number): Promise<ProductRecord | null> {
  const row = await db
    .prepare(
      `SELECT p.*, c.name AS category_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.workspace_id = ? AND p.id = ?`,
    )
    .bind(workspaceId, id)
    .first<ProductRow>();
  return row ? toProduct(row) : null;
}

export async function insertProduct(
  db: D1Database,
  workspaceId: number,
  input: {
    sku: string;
    name: string;
    unit: string;
    categoryId: number | null;
    salePrice: number;
    costPrice: number;
    lowStockThreshold: number;
    note: string;
    searchText: string;
    now: string;
  },
): Promise<number | null> {
  try {
    const res = await db
      .prepare(
        `INSERT INTO products (workspace_id, sku, name, unit, category_id, sale_price, cost_price, low_stock_threshold, stock_qty, active, note, search_text, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, 1, ?, ?, ?, ?)`,
      )
      .bind(
        workspaceId,
        input.sku,
        input.name,
        input.unit,
        input.categoryId,
        input.salePrice,
        input.costPrice,
        input.lowStockThreshold,
        input.note,
        input.searchText,
        input.now,
        input.now,
      )
      .run();
    return Number(res.meta.last_row_id);
  } catch (err) {
    if (err instanceof Error && err.message.includes('UNIQUE')) return null;
    throw err;
  }
}

export async function updateProductRow(
  db: D1Database,
  workspaceId: number,
  id: number,
  input: {
    sku: string;
    name: string;
    unit: string;
    categoryId: number | null;
    salePrice: number;
    costPrice: number;
    lowStockThreshold: number;
    active: boolean;
    note: string;
    searchText: string;
    now: string;
  },
): Promise<boolean> {
  try {
    await db
      .prepare(
        `UPDATE products SET sku = ?, name = ?, unit = ?, category_id = ?, sale_price = ?, cost_price = ?,
                            low_stock_threshold = ?, active = ?, note = ?, search_text = ?, updated_at = ?
         WHERE workspace_id = ? AND id = ?`,
      )
      .bind(
        input.sku,
        input.name,
        input.unit,
        input.categoryId,
        input.salePrice,
        input.costPrice,
        input.lowStockThreshold,
        input.active ? 1 : 0,
        input.note,
        input.searchText,
        input.now,
        workspaceId,
        id,
      )
      .run();
    return true;
  } catch (err) {
    if (err instanceof Error && err.message.includes('UNIQUE')) return false;
    throw err;
  }
}
