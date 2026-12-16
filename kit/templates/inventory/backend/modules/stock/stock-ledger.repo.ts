import { BusinessError } from '../../core/errors';

export type LedgerLine = {
  productId: number;
  qtyChange: number;
  unitCost?: number;
  updateCost?: boolean;
};

export type MovementSourceType = 'in' | 'out' | 'in_cancel' | 'out_cancel' | 'sale' | 'sale_cancel';

export function buildStockChangeStatements(
  db: D1Database,
  opts: {
    workspaceId: number;
    lines: LedgerLine[];
    sourceType: MovementSourceType;
    sourceIdStmt: string;
    sourceIdBinds: unknown[];
    userId: number;
    now: string;
  },
): D1PreparedStatement[] {
  const stmts: D1PreparedStatement[] = [];
  for (const line of opts.lines) {
    if (line.updateCost && line.unitCost !== undefined) {
      stmts.push(
        db
          .prepare('UPDATE products SET stock_qty = stock_qty + ?, cost_price = ?, updated_at = ? WHERE workspace_id = ? AND id = ?')
          .bind(line.qtyChange, line.unitCost, opts.now, opts.workspaceId, line.productId),
      );
    } else {
      stmts.push(
        db
          .prepare('UPDATE products SET stock_qty = stock_qty + ?, updated_at = ? WHERE workspace_id = ? AND id = ?')
          .bind(line.qtyChange, opts.now, opts.workspaceId, line.productId),
      );
    }
    stmts.push(
      db
        .prepare(
          `INSERT INTO stock_movements (workspace_id, product_id, qty_change, balance_after, source_type, source_id, created_by, created_at)
           VALUES (?, ?, ?, (SELECT stock_qty FROM products WHERE id = ?), ?, (${opts.sourceIdStmt}), ?, ?)`, // sql-safe: static SQL fragment with bound params
        )
        .bind(
          opts.workspaceId,
          line.productId,
          line.qtyChange,
          line.productId,
          opts.sourceType,
          ...opts.sourceIdBinds,
          opts.userId,
          opts.now,
        ),
    );
  }
  return stmts;
}

export async function throwShortageIfConstraintFailed(
  db: D1Database,
  workspaceId: number,
  needed: Array<{ productId: number; qty: number }>,
  err: unknown,
  customMessage?: string,
): Promise<never> {
  if (err instanceof Error && (err.message.includes('CHECK') || err.message.includes('constraint'))) {
    if (customMessage) throw new BusinessError(409, customMessage);
    for (const item of needed) {
      const p = await db
        .prepare('SELECT name, unit, stock_qty FROM products WHERE workspace_id = ? AND id = ?')
        .bind(workspaceId, item.productId)
        .first<{ name: string; unit: string; stock_qty: number }>();
      if (p && p.stock_qty < item.qty) {
        throw new BusinessError(409, `Không đủ hàng: ${p.name} chỉ còn ${p.stock_qty} ${p.unit}.`);
      }
    }
    throw new BusinessError(409, 'Không đủ hàng trong kho.');
  }
  throw err;
}
