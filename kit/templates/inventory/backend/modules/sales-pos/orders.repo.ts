import { buildStockChangeStatements, throwShortageIfConstraintFailed } from '../stock/index';
import { vnDayRangeToUtc } from '../../core/utils/vn-time';

export type OrderItem = {
  id: number;
  code: string;
  status: 'done' | 'cancelled';
  subtotal: number;
  discount: number;
  total: number;
  costTotal: number;
  grossProfit: number;
  paymentMethod: 'cash' | 'transfer';
  customerId: number | null;
  customerName: string;
  customerPhone: string;
  note: string;
  lineCount: number;
  createdBy: string;
  createdAt: string;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelReason: string;
};

export type OrderLineDetail = {
  productId: number;
  sku: string;
  name: string;
  unit: string;
  qty: number;
  unitPrice: number;
  unitCost: number;
  lineTotal: number;
  lineDiscount: number;
};

export type OrderDetail = Omit<OrderItem, 'lineCount'> & {
  lines: OrderLineDetail[];
};

export async function listOrders(
  db: D1Database,
  workspaceId: number,
  opts: {
    status?: 'done' | 'cancelled';
    q?: string;
    customerId?: number;
    from?: string;
    to?: string;
    page: number;
    pageSize: number;
  },
): Promise<{ items: OrderItem[]; total: number; sumTotal: number }> {
  const conds: string[] = ['o.workspace_id = ?'];
  const binds: unknown[] = [workspaceId];

  if (opts.status) {
    conds.push('o.status = ?');
    binds.push(opts.status);
  }
  if (opts.customerId !== undefined) {
    conds.push('o.customer_id = ?');
    binds.push(opts.customerId);
  }
  if (opts.q) {
    conds.push('instr(o.search_text, ?) > 0');
    binds.push(opts.q);
  }
  if (opts.from) {
    conds.push('o.created_at >= ?');
    binds.push(vnDayRangeToUtc(opts.from, opts.from).startUtc);
  }
  if (opts.to) {
    conds.push('o.created_at < ?');
    binds.push(vnDayRangeToUtc(opts.to, opts.to).endUtc);
  }

  const where = conds.join(' AND ');
  const agg = await db
    .prepare(
      `SELECT COUNT(*) AS cnt,
              COALESCE(SUM(CASE WHEN o.status = 'done' THEN o.total ELSE 0 END), 0) AS sum_total
       FROM sales_orders o WHERE ${where}`,
    )
    .bind(...binds)
    .first<{ cnt: number; sum_total: number }>();

  const offset = (opts.page - 1) * opts.pageSize;
  const rows = await db
    .prepare(
      `SELECT o.*, u.display_name AS created_by_name, cu.display_name AS cancelled_by_name,
              (SELECT COUNT(*) FROM sales_order_lines l WHERE l.order_id = o.id) AS line_count
       FROM sales_orders o
       JOIN users u ON u.id = o.created_by
       LEFT JOIN users cu ON cu.id = o.cancelled_by
       WHERE ${where}
       ORDER BY o.created_at DESC, o.id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...binds, opts.pageSize, offset)
    .all<{
      id: number;
      code: string;
      status: 'done' | 'cancelled';
      subtotal: number;
      discount: number;
      total: number;
      cost_total: number;
      payment_method: 'cash' | 'transfer';
      customer_id: number | null;
      customer_name: string;
      customer_phone: string;
      note: string;
      created_by_name: string;
      created_at: string;
      cancelled_at: string | null;
      cancelled_by_name: string | null;
      cancel_reason: string;
      line_count: number;
    }>();

  return {
    items: rows.results.map((r) => ({
      id: r.id,
      code: r.code,
      status: r.status,
      subtotal: r.subtotal,
      discount: r.discount,
      total: r.total,
      costTotal: r.cost_total,
      grossProfit: r.total - r.cost_total,
      paymentMethod: r.payment_method,
      customerId: r.customer_id,
      customerName: r.customer_name,
      customerPhone: r.customer_phone,
      note: r.note,
      lineCount: Number(r.line_count),
      createdBy: r.created_by_name,
      createdAt: r.created_at,
      cancelledAt: r.cancelled_at,
      cancelledBy: r.cancelled_by_name,
      cancelReason: r.cancel_reason,
    })),
    total: Number(agg?.cnt ?? 0),
    sumTotal: Number(agg?.sum_total ?? 0),
  };
}

export async function findOrderById(db: D1Database, workspaceId: number, id: number): Promise<OrderDetail | null> {
  const r = await db
    .prepare(
      `SELECT o.*, u.display_name AS created_by_name, cu.display_name AS cancelled_by_name
       FROM sales_orders o
       JOIN users u ON u.id = o.created_by
       LEFT JOIN users cu ON cu.id = o.cancelled_by
       WHERE o.workspace_id = ? AND o.id = ?`,
    )
    .bind(workspaceId, id)
    .first<{
      id: number;
      code: string;
      status: 'done' | 'cancelled';
      subtotal: number;
      discount: number;
      total: number;
      cost_total: number;
      payment_method: 'cash' | 'transfer';
      customer_id: number | null;
      customer_name: string;
      customer_phone: string;
      note: string;
      created_by_name: string;
      created_at: string;
      cancelled_at: string | null;
      cancelled_by_name: string | null;
      cancel_reason: string;
    }>();
  if (!r) return null;

  const lineRows = await db
    .prepare(
      `SELECT product_id, sku, name, unit, qty, unit_price, unit_cost, line_total, line_discount
       FROM sales_order_lines WHERE order_id = ? ORDER BY id ASC`,
    )
    .bind(id)
    .all<{
      product_id: number;
      sku: string;
      name: string;
      unit: string;
      qty: number;
      unit_price: number;
      unit_cost: number;
      line_total: number;
      line_discount: number;
    }>();

  return {
    id: r.id,
    code: r.code,
    status: r.status,
    subtotal: r.subtotal,
    discount: r.discount,
    total: r.total,
    costTotal: r.cost_total,
    grossProfit: r.total - r.cost_total,
    paymentMethod: r.payment_method,
    customerId: r.customer_id,
    customerName: r.customer_name,
    customerPhone: r.customer_phone,
    note: r.note,
    createdBy: r.created_by_name,
    createdAt: r.created_at,
    cancelledAt: r.cancelled_at,
    cancelledBy: r.cancelled_by_name,
    cancelReason: r.cancel_reason,
    lines: lineRows.results.map((l) => ({
      productId: l.product_id,
      sku: l.sku,
      name: l.name,
      unit: l.unit,
      qty: l.qty,
      unitPrice: l.unit_price,
      unitCost: l.unit_cost,
      lineTotal: l.line_total,
      lineDiscount: l.line_discount,
    })),
  };
}

export async function insertOrderAtomic(
  db: D1Database,
  input: {
    workspaceId: number;
    subtotal: number;
    discount: number;
    total: number;
    costTotal: number;
    paymentMethod: 'cash' | 'transfer';
    customerId: number | null;
    customerName: string;
    customerPhone: string;
    note: string;
    searchText: string;
    userId: number;
    now: string;
    lines: OrderLineDetail[];
  },
): Promise<number> {
  const codeExpr = `('DH-' || printf('%06d', (SELECT last_no FROM workspace_counters WHERE workspace_id = ? AND kind = 'DH')))`;
  const orderIdExpr = `SELECT id FROM sales_orders WHERE workspace_id = ? AND code = ${codeExpr}`; // sql-safe: static SQL fragment with bound params

  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO workspace_counters (workspace_id, kind, last_no) VALUES (?, 'DH', 1)
         ON CONFLICT(workspace_id, kind) DO UPDATE SET last_no = last_no + 1`,
      )
      .bind(input.workspaceId),
    db
      .prepare(
        `INSERT INTO sales_orders (
           workspace_id, code, status, subtotal, discount, total, cost_total, payment_method,
           customer_id, customer_name, customer_phone, note, search_text, created_by, created_at
         ) VALUES (?, ${codeExpr}, 'done', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        input.workspaceId,
        input.workspaceId,
        input.subtotal,
        input.discount,
        input.total,
        input.costTotal,
        input.paymentMethod,
        input.customerId,
        input.customerName,
        input.customerPhone,
        input.note,
        input.searchText,
        input.userId,
        input.now,
      ),
  ];

  for (const l of input.lines) {
    stmts.push(
      db
        .prepare(
          `INSERT INTO sales_order_lines (
             order_id, product_id, sku, name, unit, qty, unit_price, unit_cost, line_total, line_discount
           ) VALUES ((${orderIdExpr}), ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .bind(
          input.workspaceId,
          input.workspaceId,
          l.productId,
          l.sku,
          l.name,
          l.unit,
          l.qty,
          l.unitPrice,
          l.unitCost,
          l.lineTotal,
          l.lineDiscount,
        ),
    );
  }

  stmts.push(
    ...buildStockChangeStatements(db, {
      workspaceId: input.workspaceId,
      lines: input.lines.map((l) => ({ productId: l.productId, qtyChange: -l.qty })),
      sourceType: 'sale',
      sourceIdStmt: orderIdExpr,
      sourceIdBinds: [input.workspaceId, input.workspaceId],
      userId: input.userId,
      now: input.now,
    }),
  );

  try {
    await db.batch(stmts);
  } catch (err) {
    await throwShortageIfConstraintFailed(
      db,
      input.workspaceId,
      input.lines.map((l) => ({ productId: l.productId, qty: l.qty })),
      err,
    );
  }

  const created = await db
    .prepare('SELECT id FROM sales_orders WHERE workspace_id = ? ORDER BY id DESC LIMIT 1')
    .bind(input.workspaceId)
    .first<{ id: number }>();
  return Number(created!.id);
}

export async function cancelOrderAtomic(
  db: D1Database,
  workspaceId: number,
  order: OrderDetail,
  userId: number,
  reason: string,
  now: string,
): Promise<void> {
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `UPDATE sales_orders SET status = 'cancelled', cancelled_at = ?, cancelled_by = ?, cancel_reason = ?
         WHERE workspace_id = ? AND id = ? AND status = 'done'`,
      )
      .bind(now, userId, reason, workspaceId, order.id),
    ...buildStockChangeStatements(db, {
      workspaceId,
      lines: order.lines.map((l) => ({ productId: l.productId, qtyChange: l.qty })),
      sourceType: 'sale_cancel',
      sourceIdStmt: '?',
      sourceIdBinds: [order.id],
      userId,
      now,
    }),
  ];

  await db.batch(stmts);
}
