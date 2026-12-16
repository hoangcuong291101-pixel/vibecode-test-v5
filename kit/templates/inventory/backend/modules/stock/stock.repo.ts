import type { CounterKind } from '../product-catalog/index';
import { buildStockChangeStatements, throwShortageIfConstraintFailed } from './stock-ledger.repo';
import { vnDayRangeToUtc } from '../../core/utils/vn-time';

export type StockDocItem = {
  id: number;
  code: string;
  type: 'in' | 'out';
  reason: string;
  status: 'done' | 'cancelled';
  supplier: { id: number; name: string } | null;
  note: string;
  lineCount: number;
  totalCost: number;
  createdBy: string;
  createdAt: string;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelReason: string;
};

export type StockDocLineDetail = {
  productId: number;
  sku: string;
  name: string;
  unit: string;
  qty: number;
  unitCost: number;
};

export type StockDocDetail = Omit<StockDocItem, 'lineCount'> & {
  lines: StockDocLineDetail[];
};

export type StockMovementItem = {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  unit: string;
  qtyChange: number;
  balanceAfter: number;
  sourceType: string;
  sourceId: number;
  sourceCode: string;
  createdBy: string;
  createdAt: string;
};

export async function listStockDocs(
  db: D1Database,
  workspaceId: number,
  opts: { type?: 'in' | 'out'; status?: 'done' | 'cancelled'; q?: string; from?: string; to?: string; page: number; pageSize: number },
): Promise<{ items: StockDocItem[]; total: number }> {
  const conds: string[] = ['d.workspace_id = ?'];
  const binds: unknown[] = [workspaceId];

  if (opts.type) {
    conds.push('d.type = ?');
    binds.push(opts.type);
  }
  if (opts.status) {
    conds.push('d.status = ?');
    binds.push(opts.status);
  }
  if (opts.q) {
    conds.push('(instr(lower(d.code), ?) > 0 OR instr(lower(d.note), ?) > 0 OR instr(lower(COALESCE(s.name, \'\')), ?) > 0)');
    const qLow = opts.q.toLowerCase();
    binds.push(qLow, qLow, qLow);
  }
  if (opts.from) {
    conds.push('d.created_at >= ?');
    binds.push(vnDayRangeToUtc(opts.from, opts.from).startUtc);
  }
  if (opts.to) {
    conds.push('d.created_at < ?');
    binds.push(vnDayRangeToUtc(opts.to, opts.to).endUtc);
  }

  const where = conds.join(' AND ');
  const cnt = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM stock_docs d LEFT JOIN suppliers s ON s.id = d.supplier_id WHERE ${where}`) // sql-safe: static SQL fragment with bound params
    .bind(...binds)
    .first<{ cnt: number }>();

  const offset = (opts.page - 1) * opts.pageSize;
  const rows = await db
    .prepare(
      `SELECT d.id, d.code, d.type, d.reason, d.status, d.supplier_id, s.name AS supplier_name,
              d.note, d.total_cost, u.display_name AS created_by_name, d.created_at,
              d.cancelled_at, cu.display_name AS cancelled_by_name, d.cancel_reason,
              (SELECT COUNT(*) FROM stock_doc_lines l WHERE l.doc_id = d.id) AS line_count
       FROM stock_docs d
       LEFT JOIN suppliers s ON s.id = d.supplier_id
       JOIN users u ON u.id = d.created_by
       LEFT JOIN users cu ON cu.id = d.cancelled_by
       WHERE ${where}
       ORDER BY d.created_at DESC, d.id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...binds, opts.pageSize, offset)
    .all<{
      id: number;
      code: string;
      type: 'in' | 'out';
      reason: string;
      status: 'done' | 'cancelled';
      supplier_id: number | null;
      supplier_name: string | null;
      note: string;
      total_cost: number;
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
      type: r.type,
      reason: r.reason,
      status: r.status,
      supplier: r.supplier_id && r.supplier_name ? { id: r.supplier_id, name: r.supplier_name } : null,
      note: r.note,
      lineCount: Number(r.line_count),
      totalCost: r.total_cost,
      createdBy: r.created_by_name,
      createdAt: r.created_at,
      cancelledAt: r.cancelled_at,
      cancelledBy: r.cancelled_by_name,
      cancelReason: r.cancel_reason,
    })),
    total: Number(cnt?.cnt ?? 0),
  };
}

export async function findStockDocById(db: D1Database, workspaceId: number, id: number): Promise<StockDocDetail | null> {
  const r = await db
    .prepare(
      `SELECT d.id, d.code, d.type, d.reason, d.status, d.supplier_id, s.name AS supplier_name,
              d.note, d.total_cost, u.display_name AS created_by_name, d.created_at,
              d.cancelled_at, cu.display_name AS cancelled_by_name, d.cancel_reason
       FROM stock_docs d
       LEFT JOIN suppliers s ON s.id = d.supplier_id
       JOIN users u ON u.id = d.created_by
       LEFT JOIN users cu ON cu.id = d.cancelled_by
       WHERE d.workspace_id = ? AND d.id = ?`,
    )
    .bind(workspaceId, id)
    .first<{
      id: number;
      code: string;
      type: 'in' | 'out';
      reason: string;
      status: 'done' | 'cancelled';
      supplier_id: number | null;
      supplier_name: string | null;
      note: string;
      total_cost: number;
      created_by_name: string;
      created_at: string;
      cancelled_at: string | null;
      cancelled_by_name: string | null;
      cancel_reason: string;
    }>();
  if (!r) return null;

  const lineRows = await db
    .prepare(
      `SELECT l.product_id, p.sku, p.name, p.unit, l.qty, l.unit_cost
       FROM stock_doc_lines l
       JOIN products p ON p.id = l.product_id
       WHERE l.doc_id = ?
       ORDER BY l.id ASC`,
    )
    .bind(id)
    .all<{ product_id: number; sku: string; name: string; unit: string; qty: number; unit_cost: number }>();

  return {
    id: r.id,
    code: r.code,
    type: r.type,
    reason: r.reason,
    status: r.status,
    supplier: r.supplier_id && r.supplier_name ? { id: r.supplier_id, name: r.supplier_name } : null,
    note: r.note,
    totalCost: r.total_cost,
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
      unitCost: l.unit_cost,
    })),
  };
}

export async function insertStockDocAtomic(
  db: D1Database,
  input: {
    workspaceId: number;
    type: 'in' | 'out';
    reason: string;
    supplierId: number | null;
    note: string;
    totalCost: number;
    userId: number;
    now: string;
    lines: Array<{ productId: number; qty: number; unitCost: number }>;
  },
): Promise<number> {
  const kind: CounterKind = input.type === 'in' ? 'PN' : 'PX';
  const codeExpr = `('${kind}-' || printf('%06d', (SELECT last_no FROM workspace_counters WHERE workspace_id = ? AND kind = '${kind}')))`; // sql-safe: static SQL fragment with bound params
  const docIdExpr = `SELECT id FROM stock_docs WHERE workspace_id = ? AND code = ${codeExpr}`; // sql-safe: static SQL fragment with bound params

  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO workspace_counters (workspace_id, kind, last_no) VALUES (?, ?, 1)
         ON CONFLICT(workspace_id, kind) DO UPDATE SET last_no = last_no + 1`,
      )
      .bind(input.workspaceId, kind),
    db
      .prepare(
        `INSERT INTO stock_docs (workspace_id, code, type, reason, supplier_id, note, status, total_cost, created_by, created_at)
         VALUES (?, ${codeExpr}, ?, ?, ?, ?, 'done', ?, ?, ?)`,
      )
      .bind(
        input.workspaceId,
        input.workspaceId,
        input.type,
        input.reason,
        input.supplierId,
        input.note,
        input.totalCost,
        input.userId,
        input.now,
      ),
  ];

  for (const line of input.lines) {
    stmts.push(
      db
        .prepare(`INSERT INTO stock_doc_lines (doc_id, product_id, qty, unit_cost) VALUES ((${docIdExpr}), ?, ?, ?)`) // sql-safe: static SQL fragment with bound params
        .bind(input.workspaceId, input.workspaceId, line.productId, line.qty, line.unitCost),
    );
  }

  stmts.push(
    ...buildStockChangeStatements(db, {
      workspaceId: input.workspaceId,
      lines: input.lines.map((l) => ({
        productId: l.productId,
        qtyChange: input.type === 'in' ? l.qty : -l.qty,
        unitCost: l.unitCost,
        updateCost: input.type === 'in' && input.reason === 'purchase',
      })),
      sourceType: input.type,
      sourceIdStmt: docIdExpr,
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
      input.type === 'out' ? input.lines.map((l) => ({ productId: l.productId, qty: l.qty })) : [],
      err,
    );
  }

  const created = await db
    .prepare('SELECT id FROM stock_docs WHERE workspace_id = ? ORDER BY id DESC LIMIT 1')
    .bind(input.workspaceId)
    .first<{ id: number }>();
  return Number(created!.id);
}

export async function cancelStockDocAtomic(
  db: D1Database,
  workspaceId: number,
  doc: StockDocDetail,
  userId: number,
  reason: string,
  now: string,
): Promise<void> {
  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `UPDATE stock_docs SET status = 'cancelled', cancelled_at = ?, cancelled_by = ?, cancel_reason = ?
         WHERE workspace_id = ? AND id = ? AND status = 'done'`,
      )
      .bind(now, userId, reason, workspaceId, doc.id),
    ...buildStockChangeStatements(db, {
      workspaceId,
      lines: doc.lines.map((l) => ({
        productId: l.productId,
        qtyChange: doc.type === 'in' ? -l.qty : l.qty,
      })),
      sourceType: doc.type === 'in' ? 'in_cancel' : 'out_cancel',
      sourceIdStmt: '?',
      sourceIdBinds: [doc.id],
      userId,
      now,
    }),
  ];

  try {
    await db.batch(stmts);
  } catch (err) {
    await throwShortageIfConstraintFailed(
      db,
      workspaceId,
      doc.type === 'in' ? doc.lines.map((l) => ({ productId: l.productId, qty: l.qty })) : [],
      err,
    );
  }
}

export async function listStockMovements(
  db: D1Database,
  workspaceId: number,
  opts: { productId?: number; from?: string; to?: string; page: number; pageSize: number },
): Promise<{ items: StockMovementItem[]; total: number }> {
  const conds: string[] = ['m.workspace_id = ?'];
  const binds: unknown[] = [workspaceId];

  if (opts.productId !== undefined) {
    conds.push('m.product_id = ?');
    binds.push(opts.productId);
  }
  if (opts.from) {
    conds.push('m.created_at >= ?');
    binds.push(vnDayRangeToUtc(opts.from, opts.from).startUtc);
  }
  if (opts.to) {
    conds.push('m.created_at < ?');
    binds.push(vnDayRangeToUtc(opts.to, opts.to).endUtc);
  }

  const where = conds.join(' AND ');
  const cnt = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM stock_movements m WHERE ${where}`) // sql-safe: static SQL fragment with bound params
    .bind(...binds)
    .first<{ cnt: number }>();

  const offset = (opts.page - 1) * opts.pageSize;
  const rows = await db
    .prepare(
      `SELECT m.id, m.product_id, p.name AS product_name, p.sku, p.unit,
              m.qty_change, m.balance_after, m.source_type, m.source_id,
              u.display_name AS created_by_name, m.created_at,
              COALESCE(sd.code, so.code, '#' || m.source_id) AS source_code
       FROM stock_movements m
       JOIN products p ON p.id = m.product_id
       JOIN users u ON u.id = m.created_by
       LEFT JOIN stock_docs sd ON m.source_type IN ('in', 'out', 'in_cancel', 'out_cancel') AND sd.id = m.source_id
       LEFT JOIN sales_orders so ON m.source_type IN ('sale', 'sale_cancel') AND so.id = m.source_id
       WHERE ${where}
       ORDER BY m.created_at DESC, m.id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...binds, opts.pageSize, offset)
    .all<{
      id: number;
      product_id: number;
      product_name: string;
      sku: string;
      unit: string;
      qty_change: number;
      balance_after: number;
      source_type: string;
      source_id: number;
      created_by_name: string;
      created_at: string;
      source_code: string;
    }>();

  return {
    items: rows.results.map((r) => ({
      id: r.id,
      productId: r.product_id,
      productName: r.product_name,
      sku: r.sku,
      unit: r.unit,
      qtyChange: r.qty_change,
      balanceAfter: r.balance_after,
      sourceType: r.source_type,
      sourceId: r.source_id,
      sourceCode: r.source_code,
      createdBy: r.created_by_name,
      createdAt: r.created_at,
    })),
    total: Number(cnt?.cnt ?? 0),
  };
}

export async function listLowStockProducts(db: D1Database, workspaceId: number) {
  const rows = await db
    .prepare(
      `SELECT id, sku, name, unit, stock_qty, low_stock_threshold
       FROM products
       WHERE workspace_id = ? AND active = 1 AND low_stock_threshold > 0 AND stock_qty <= low_stock_threshold
       ORDER BY stock_qty ASC, name COLLATE NOCASE ASC
       LIMIT 50`,
    )
    .bind(workspaceId)
    .all<{ id: number; sku: string; name: string; unit: string; stock_qty: number; low_stock_threshold: number }>();

  const counts = await db
    .prepare(
      `SELECT
         SUM(CASE WHEN stock_qty = 0 THEN 1 ELSE 0 END) AS out_count,
         SUM(CASE WHEN stock_qty > 0 AND stock_qty <= low_stock_threshold THEN 1 ELSE 0 END) AS low_count
       FROM products
       WHERE workspace_id = ? AND active = 1 AND low_stock_threshold > 0`,
    )
    .bind(workspaceId)
    .first<{ out_count: number | null; low_count: number | null }>();

  return {
    items: rows.results.map((r) => ({
      id: r.id,
      sku: r.sku,
      name: r.name,
      unit: r.unit,
      stockQty: r.stock_qty,
      lowStockThreshold: r.low_stock_threshold,
    })),
    outCount: Number(counts?.out_count ?? 0),
    lowCount: Number(counts?.low_count ?? 0),
  };
}

export async function listAllProductsForCsv(db: D1Database, workspaceId: number) {
  const rows = await db
    .prepare(
      `SELECT p.sku, p.name, COALESCE(c.name, '') AS category_name, p.unit, p.stock_qty, p.low_stock_threshold, p.cost_price, p.sale_price
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.workspace_id = ?
       ORDER BY p.name COLLATE NOCASE ASC`,
    )
    .bind(workspaceId)
    .all<{
      sku: string;
      name: string;
      category_name: string;
      unit: string;
      stock_qty: number;
      low_stock_threshold: number;
      cost_price: number;
      sale_price: number;
    }>();
  return rows.results;
}
