export type CustomerRecord = {
  id: number;
  workspaceId: number;
  name: string;
  phone: string;
  note: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  createdAt: string;
  updatedAt: string;
};

type CustomerStatsRow = {
  id: number;
  workspace_id: number;
  name: string;
  phone: string;
  note: string;
  order_count: number;
  total_spent: number;
  last_order_at: string | null;
  created_at: string;
  updated_at: string;
};

const toCustomer = (r: CustomerStatsRow): CustomerRecord => ({
  id: r.id,
  workspaceId: r.workspace_id,
  name: r.name,
  phone: r.phone,
  note: r.note,
  orderCount: Number(r.order_count ?? 0),
  totalSpent: Number(r.total_spent ?? 0),
  lastOrderAt: r.last_order_at ?? null,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const STATS_SELECT = `
  SELECT c.id, c.workspace_id, c.name, c.phone, c.note, c.created_at, c.updated_at,
         COUNT(CASE WHEN o.status = 'done' THEN 1 END) AS order_count,
         COALESCE(SUM(CASE WHEN o.status = 'done' THEN o.total ELSE 0 END), 0) AS total_spent,
         MAX(CASE WHEN o.status = 'done' THEN o.created_at END) AS last_order_at
  FROM customers c
  LEFT JOIN sales_orders o ON o.customer_id = c.id AND o.workspace_id = c.workspace_id
`;

export async function listCustomers(
  db: D1Database,
  workspaceId: number,
  opts: { q: string; sort: 'spent' | 'recent' | 'name'; page: number; pageSize: number },
): Promise<{ items: CustomerRecord[]; total: number }> {
  const conds: string[] = ['c.workspace_id = ?'];
  const binds: unknown[] = [workspaceId];
  if (opts.q) {
    conds.push('instr(c.search_text, ?) > 0');
    binds.push(opts.q);
  }
  const where = conds.join(' AND ');
  const cnt = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM customers c WHERE ${where}`) // sql-safe: static SQL fragment with bound params
    .bind(...binds)
    .first<{ cnt: number }>();

  const orderBy =
    opts.sort === 'recent'
      ? 'last_order_at DESC NULLS LAST, c.id DESC'
      : opts.sort === 'name'
        ? 'c.name COLLATE NOCASE ASC, c.id DESC'
        : 'total_spent DESC, c.name COLLATE NOCASE ASC';

  const offset = (opts.page - 1) * opts.pageSize;
  const rows = await db
    .prepare(
      `${STATS_SELECT}
       WHERE ${where}
       GROUP BY c.id
       ORDER BY ${orderBy}
       LIMIT ? OFFSET ?`,
    )
    .bind(...binds, opts.pageSize, offset)
    .all<CustomerStatsRow>();

  return {
    items: rows.results.map(toCustomer),
    total: Number(cnt?.cnt ?? 0),
  };
}

export async function findCustomerById(
  db: D1Database,
  workspaceId: number,
  id: number,
): Promise<CustomerRecord | null> {
  const row = await db
    .prepare(`${STATS_SELECT} WHERE c.workspace_id = ? AND c.id = ? GROUP BY c.id`)
    .bind(workspaceId, id)
    .first<CustomerStatsRow>();
  return row ? toCustomer(row) : null;
}

export async function listRecentCustomerOrders(db: D1Database, workspaceId: number, customerId: number) {
  const rows = await db
    .prepare(
      `SELECT o.id, o.code, o.created_at, o.total, o.status,
              (SELECT COUNT(*) FROM sales_order_lines l WHERE l.order_id = o.id) AS item_count
       FROM sales_orders o
       WHERE o.workspace_id = ? AND o.customer_id = ?
       ORDER BY o.created_at DESC, o.id DESC
       LIMIT 10`,
    )
    .bind(workspaceId, customerId)
    .all<{ id: number; code: string; created_at: string; total: number; status: 'done' | 'cancelled'; item_count: number }>();
  return rows.results.map((r) => ({
    id: r.id,
    code: r.code,
    createdAt: r.created_at,
    itemCount: Number(r.item_count),
    total: r.total,
    status: r.status,
  }));
}

export async function findCustomerByPhone(
  db: D1Database,
  workspaceId: number,
  phone: string,
): Promise<{ id: number; name: string } | null> {
  if (!phone) return null;
  const row = await db
    .prepare('SELECT id, name FROM customers WHERE workspace_id = ? AND phone = ?')
    .bind(workspaceId, phone)
    .first<{ id: number; name: string }>();
  return row ?? null;
}

export async function insertCustomer(
  db: D1Database,
  workspaceId: number,
  input: { name: string; phone: string; note: string; searchText: string; createdBy: number; now: string },
): Promise<number | null> {
  try {
    const res = await db
      .prepare(
        `INSERT INTO customers (workspace_id, name, phone, note, search_text, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(workspaceId, input.name, input.phone, input.note, input.searchText, input.createdBy, input.now, input.now)
      .run();
    return Number(res.meta.last_row_id);
  } catch (err) {
    if (err instanceof Error && err.message.includes('UNIQUE')) return null;
    throw err;
  }
}

export async function updateCustomerRow(
  db: D1Database,
  workspaceId: number,
  id: number,
  input: { name: string; phone: string; note: string; searchText: string; now: string },
): Promise<boolean> {
  try {
    await db
      .prepare(
        `UPDATE customers SET name = ?, phone = ?, note = ?, search_text = ?, updated_at = ?
         WHERE workspace_id = ? AND id = ?`,
      )
      .bind(input.name, input.phone, input.note, input.searchText, input.now, workspaceId, id)
      .run();
    return true;
  } catch (err) {
    if (err instanceof Error && err.message.includes('UNIQUE')) return false;
    throw err;
  }
}

export async function deleteCustomerRow(db: D1Database, workspaceId: number, id: number): Promise<void> {
  await db.prepare('DELETE FROM customers WHERE workspace_id = ? AND id = ?').bind(workspaceId, id).run();
}
