import { buildStockChangeStatements, throwShortageIfConstraintFailed } from './stock-ledger.repo';

export type StockCountItem = {
  id: number;
  code: string;
  status: 'draft' | 'balanced' | 'cancelled';
  note: string;
  lineCount: number;
  countedCount: number;
  plusQty: number;
  minusQty: number;
  diffValue: number;
  createdBy: string;
  createdAt: string;
  balancedAt: string | null;
  balancedBy: string | null;
};

export type StockCountLine = {
  productId: number;
  sku: string;
  name: string;
  unit: string;
  systemQty: number;
  countedQty: number | null;
  diff: number | null;
  unitCost: number;
  diffValue: number | null;
};

export type StockCountDetail = StockCountItem & {
  lines: StockCountLine[];
  inDoc: { id: number; code: string } | null;
  outDoc: { id: number; code: string } | null;
};

export async function listStockCounts(
  db: D1Database,
  workspaceId: number,
  opts: { status?: 'draft' | 'balanced' | 'cancelled'; page: number; pageSize: number },
): Promise<{ items: StockCountItem[]; total: number }> {
  const conds: string[] = ['sc.workspace_id = ?'];
  const binds: unknown[] = [workspaceId];
  if (opts.status) {
    conds.push('sc.status = ?');
    binds.push(opts.status);
  }
  const where = conds.join(' AND ');
  const cnt = await db
    .prepare(`SELECT COUNT(*) AS cnt FROM stock_counts sc WHERE ${where}`) // sql-safe: static SQL fragment with bound params
    .bind(...binds)
    .first<{ cnt: number }>();

  const offset = (opts.page - 1) * opts.pageSize;
  const rows = await db
    .prepare(
      `SELECT sc.id, sc.code, sc.status, sc.note, u.display_name AS created_by_name, sc.created_at,
              sc.balanced_at, bu.display_name AS balanced_by_name
       FROM stock_counts sc
       JOIN users u ON u.id = sc.created_by
       LEFT JOIN users bu ON bu.id = sc.balanced_by
       WHERE ${where}
       ORDER BY sc.created_at DESC, sc.id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...binds, opts.pageSize, offset)
    .all<{
      id: number;
      code: string;
      status: 'draft' | 'balanced' | 'cancelled';
      note: string;
      created_by_name: string;
      created_at: string;
      balanced_at: string | null;
      balanced_by_name: string | null;
    }>();

  const items: StockCountItem[] = [];
  for (const r of rows.results) {
    const detail = await findStockCountById(db, workspaceId, r.id);
    if (detail) {
      const { lines: _l, inDoc: _i, outDoc: _o, ...summary } = detail;
      items.push(summary);
    }
  }
  return { items, total: Number(cnt?.cnt ?? 0) };
}

export async function findStockCountById(
  db: D1Database,
  workspaceId: number,
  id: number,
): Promise<StockCountDetail | null> {
  const r = await db
    .prepare(
      `SELECT sc.id, sc.code, sc.status, sc.note, u.display_name AS created_by_name, sc.created_at,
              sc.balanced_at, bu.display_name AS balanced_by_name,
              sc.in_doc_id, ind.code AS in_doc_code,
              sc.out_doc_id, outd.code AS out_doc_code
       FROM stock_counts sc
       JOIN users u ON u.id = sc.created_by
       LEFT JOIN users bu ON bu.id = sc.balanced_by
       LEFT JOIN stock_docs ind ON ind.id = sc.in_doc_id
       LEFT JOIN stock_docs outd ON outd.id = sc.out_doc_id
       WHERE sc.workspace_id = ? AND sc.id = ?`,
    )
    .bind(workspaceId, id)
    .first<{
      id: number;
      code: string;
      status: 'draft' | 'balanced' | 'cancelled';
      note: string;
      created_by_name: string;
      created_at: string;
      balanced_at: string | null;
      balanced_by_name: string | null;
      in_doc_id: number | null;
      in_doc_code: string | null;
      out_doc_id: number | null;
      out_doc_code: string | null;
    }>();
  if (!r) return null;

  const lineRows = await db
    .prepare(
      `SELECT l.product_id, p.sku, p.name, p.unit,
              p.stock_qty AS live_stock, p.cost_price AS live_cost,
              l.counted_qty, l.system_qty AS frozen_system, l.diff AS frozen_diff, l.unit_cost AS frozen_cost
       FROM stock_count_lines l
       JOIN products p ON p.id = l.product_id
       WHERE l.count_id = ?
       ORDER BY l.id ASC`,
    )
    .bind(id)
    .all<{
      product_id: number;
      sku: string;
      name: string;
      unit: string;
      live_stock: number;
      live_cost: number;
      counted_qty: number | null;
      frozen_system: number | null;
      frozen_diff: number | null;
      frozen_cost: number | null;
    }>();

  let countedCount = 0;
  let plusQty = 0;
  let minusQty = 0;
  let diffValue = 0;

  const lines: StockCountLine[] = lineRows.results.map((l) => {
    const isDraft = r.status === 'draft';
    const systemQty = isDraft ? l.live_stock : (l.frozen_system ?? l.live_stock);
    const unitCost = isDraft ? l.live_cost : (l.frozen_cost ?? l.live_cost);
    const diff = l.counted_qty === null ? null : isDraft ? l.counted_qty - systemQty : (l.frozen_diff ?? 0);
    const lineDiffVal = diff === null ? null : diff * unitCost;
    if (l.counted_qty !== null) countedCount++;
    if (diff !== null) {
      if (diff > 0) plusQty += diff;
      if (diff < 0) minusQty += -diff;
      diffValue += diff * unitCost;
    }
    return {
      productId: l.product_id,
      sku: l.sku,
      name: l.name,
      unit: l.unit,
      systemQty,
      countedQty: l.counted_qty,
      diff,
      unitCost,
      diffValue: lineDiffVal,
    };
  });

  return {
    id: r.id,
    code: r.code,
    status: r.status,
    note: r.note,
    lineCount: lines.length,
    countedCount,
    plusQty,
    minusQty,
    diffValue,
    createdBy: r.created_by_name,
    createdAt: r.created_at,
    balancedAt: r.balanced_at,
    balancedBy: r.balanced_by_name,
    inDoc: r.in_doc_id && r.in_doc_code ? { id: r.in_doc_id, code: r.in_doc_code } : null,
    outDoc: r.out_doc_id && r.out_doc_code ? { id: r.out_doc_id, code: r.out_doc_code } : null,
    lines,
  };
}

export async function insertStockCount(
  db: D1Database,
  workspaceId: number,
  userId: number,
  note: string,
  productIds: number[],
  now: string,
): Promise<number> {
  const codeExpr = `('KK-' || printf('%06d', (SELECT last_no FROM workspace_counters WHERE workspace_id = ? AND kind = 'KK')))`;
  const countIdExpr = `SELECT id FROM stock_counts WHERE workspace_id = ? AND code = ${codeExpr}`; // sql-safe: static SQL fragment with bound params

  const stmts: D1PreparedStatement[] = [
    db
      .prepare(
        `INSERT INTO workspace_counters (workspace_id, kind, last_no) VALUES (?, 'KK', 1)
         ON CONFLICT(workspace_id, kind) DO UPDATE SET last_no = last_no + 1`,
      )
      .bind(workspaceId),
    db
      .prepare(
        `INSERT INTO stock_counts (workspace_id, code, status, note, created_by, created_at, updated_at)
         VALUES (?, ${codeExpr}, 'draft', ?, ?, ?, ?)`,
      )
      .bind(workspaceId, workspaceId, note, userId, now, now),
  ];

  for (const pid of productIds) {
    stmts.push(
      db
        .prepare(`INSERT OR IGNORE INTO stock_count_lines (count_id, product_id) VALUES ((${countIdExpr}), ?)`) // sql-safe: static SQL fragment with bound params
        .bind(workspaceId, workspaceId, pid),
    );
  }

  await db.batch(stmts);
  const created = await db
    .prepare('SELECT id FROM stock_counts WHERE workspace_id = ? ORDER BY id DESC LIMIT 1')
    .bind(workspaceId)
    .first<{ id: number }>();
  return Number(created!.id);
}

export async function addLinesToStockCount(
  db: D1Database,
  countId: number,
  productIds: number[],
  now: string,
): Promise<void> {
  const stmts = productIds.map((pid) =>
    db.prepare('INSERT OR IGNORE INTO stock_count_lines (count_id, product_id) VALUES (?, ?)').bind(countId, pid),
  );
  stmts.push(db.prepare('UPDATE stock_counts SET updated_at = ? WHERE id = ?').bind(now, countId));
  await db.batch(stmts);
}

export async function saveCountedQuantities(
  db: D1Database,
  countId: number,
  items: Array<{ productId: number; countedQty: number | null }>,
  now: string,
): Promise<void> {
  const stmts = items.map((item) =>
    db
      .prepare('UPDATE stock_count_lines SET counted_qty = ? WHERE count_id = ? AND product_id = ?')
      .bind(item.countedQty, countId, item.productId),
  );
  stmts.push(db.prepare('UPDATE stock_counts SET updated_at = ? WHERE id = ?').bind(now, countId));
  await db.batch(stmts);
}

export async function deleteStockCountLine(db: D1Database, countId: number, productId: number): Promise<void> {
  await db
    .prepare('DELETE FROM stock_count_lines WHERE count_id = ? AND product_id = ?')
    .bind(countId, productId)
    .run();
}

export async function updateStockCountNote(db: D1Database, countId: number, note: string, now: string): Promise<void> {
  await db.prepare('UPDATE stock_counts SET note = ?, updated_at = ? WHERE id = ?').bind(note, now, countId).run();
}

export async function cancelStockCountRow(
  db: D1Database,
  countId: number,
  userId: number,
  now: string,
): Promise<void> {
  await db
    .prepare(
      `UPDATE stock_counts SET status = 'cancelled', cancelled_at = ?, cancelled_by = ?, updated_at = ?
       WHERE id = ? AND status = 'draft'`,
    )
    .bind(now, userId, now, countId)
    .run();
}

export async function balanceStockCountAtomic(
  db: D1Database,
  workspaceId: number,
  count: StockCountDetail,
  userId: number,
  now: string,
): Promise<void> {
  const plusLines = count.lines.filter((l) => l.countedQty !== null && (l.diff ?? 0) > 0);
  const minusLines = count.lines.filter((l) => l.countedQty !== null && (l.diff ?? 0) < 0);
  const docNote = `Cân bằng kho theo ${count.code}`;
  const stmts: D1PreparedStatement[] = [];

  let inDocExpr: string | null = null;
  let outDocExpr: string | null = null;

  if (plusLines.length > 0) {
    const codeExpr = `('PN-' || printf('%06d', (SELECT last_no FROM workspace_counters WHERE workspace_id = ? AND kind = 'PN')))`;
    inDocExpr = `SELECT id FROM stock_docs WHERE workspace_id = ? AND code = ${codeExpr}`; // sql-safe: static SQL fragment with bound params
    const totalCost = plusLines.reduce((s, l) => s + (l.diff ?? 0) * l.unitCost, 0);
    stmts.push(
      db
        .prepare(
          `INSERT INTO workspace_counters (workspace_id, kind, last_no) VALUES (?, 'PN', 1)
           ON CONFLICT(workspace_id, kind) DO UPDATE SET last_no = last_no + 1`,
        )
        .bind(workspaceId),
      db
        .prepare(
          `INSERT INTO stock_docs (workspace_id, code, type, reason, supplier_id, note, status, total_cost, created_by, created_at)
           VALUES (?, ${codeExpr}, 'in', 'adjust_up', NULL, ?, 'done', ?, ?, ?)`,
        )
        .bind(workspaceId, workspaceId, docNote, totalCost, userId, now),
    );
    for (const l of plusLines) {
      stmts.push(
        db
          .prepare(`INSERT INTO stock_doc_lines (doc_id, product_id, qty, unit_cost) VALUES ((${inDocExpr}), ?, ?, ?)`) // sql-safe: static SQL fragment with bound params
          .bind(workspaceId, workspaceId, l.productId, l.diff!, l.unitCost),
      );
    }
    stmts.push(
      ...buildStockChangeStatements(db, {
        workspaceId,
        lines: plusLines.map((l) => ({ productId: l.productId, qtyChange: l.diff! })),
        sourceType: 'in',
        sourceIdStmt: inDocExpr,
        sourceIdBinds: [workspaceId, workspaceId],
        userId,
        now,
      }),
    );
  }

  if (minusLines.length > 0) {
    const codeExpr = `('PX-' || printf('%06d', (SELECT last_no FROM workspace_counters WHERE workspace_id = ? AND kind = 'PX')))`;
    outDocExpr = `SELECT id FROM stock_docs WHERE workspace_id = ? AND code = ${codeExpr}`; // sql-safe: static SQL fragment with bound params
    const totalCost = minusLines.reduce((s, l) => s + Math.abs(l.diff ?? 0) * l.unitCost, 0);
    stmts.push(
      db
        .prepare(
          `INSERT INTO workspace_counters (workspace_id, kind, last_no) VALUES (?, 'PX', 1)
           ON CONFLICT(workspace_id, kind) DO UPDATE SET last_no = last_no + 1`,
        )
        .bind(workspaceId),
      db
        .prepare(
          `INSERT INTO stock_docs (workspace_id, code, type, reason, supplier_id, note, status, total_cost, created_by, created_at)
           VALUES (?, ${codeExpr}, 'out', 'adjust_down', NULL, ?, 'done', ?, ?, ?)`,
        )
        .bind(workspaceId, workspaceId, docNote, totalCost, userId, now),
    );
    for (const l of minusLines) {
      stmts.push(
        db
          .prepare(`INSERT INTO stock_doc_lines (doc_id, product_id, qty, unit_cost) VALUES ((${outDocExpr}), ?, ?, ?)`) // sql-safe: static SQL fragment with bound params
          .bind(workspaceId, workspaceId, l.productId, Math.abs(l.diff!), l.unitCost),
      );
    }
    stmts.push(
      ...buildStockChangeStatements(db, {
        workspaceId,
        lines: minusLines.map((l) => ({ productId: l.productId, qtyChange: l.diff! })),
        sourceType: 'out',
        sourceIdStmt: outDocExpr,
        sourceIdBinds: [workspaceId, workspaceId],
        userId,
        now,
      }),
    );
  }

  for (const l of count.lines) {
    if (l.countedQty !== null) {
      stmts.push(
        db
          .prepare(
            'UPDATE stock_count_lines SET system_qty = ?, diff = ?, unit_cost = ? WHERE count_id = ? AND product_id = ?',
          )
          .bind(l.systemQty, l.diff, l.unitCost, count.id, l.productId),
      );
    }
  }

  const inBind = inDocExpr ? `(${inDocExpr})` : 'NULL';
  const outBind = outDocExpr ? `(${outDocExpr})` : 'NULL';
  const docBinds: unknown[] = [];
  if (inDocExpr) docBinds.push(workspaceId, workspaceId);
  if (outDocExpr) docBinds.push(workspaceId, workspaceId);

  stmts.push(
    db
      .prepare(
        `UPDATE stock_counts
         SET status = 'balanced', balanced_at = ?, balanced_by = ?, in_doc_id = ${inBind}, out_doc_id = ${outBind}, updated_at = ?
         WHERE id = ? AND status = 'draft'`,
      )
      .bind(now, userId, ...docBinds, now, count.id),
  );

  try {
    await db.batch(stmts);
  } catch (err) {
    await throwShortageIfConstraintFailed(
      db,
      workspaceId,
      [],
      err,
      'Tồn kho vừa thay đổi, hãy bấm Cân bằng kho lại.',
    );
  }
}
