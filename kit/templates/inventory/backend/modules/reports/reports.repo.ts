import { vnDayRangeToUtc } from '../../core/utils/vn-time';

export type KpiSummary = {
  revenue: number;
  orderCount: number;
  avgOrder: number;
  grossProfit: number;
  discount: number;
};

export async function getKpiSummary(
  db: D1Database,
  workspaceId: number,
  fromYmd: string,
  toYmd: string,
): Promise<KpiSummary> {
  const { startUtc, endUtc } = vnDayRangeToUtc(fromYmd, toYmd);
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS order_count,
              COALESCE(SUM(total), 0) AS revenue,
              COALESCE(SUM(cost_total), 0) AS cost_total,
              COALESCE(SUM(discount), 0) AS discount
       FROM sales_orders
       WHERE workspace_id = ? AND status = 'done' AND created_at >= ? AND created_at < ?`,
    )
    .bind(workspaceId, startUtc, endUtc)
    .first<{ order_count: number; revenue: number; cost_total: number; discount: number }>();

  const orderCount = Number(row?.order_count ?? 0);
  const revenue = Number(row?.revenue ?? 0);
  const costTotal = Number(row?.cost_total ?? 0);
  const discount = Number(row?.discount ?? 0);
  return {
    revenue,
    orderCount,
    avgOrder: orderCount > 0 ? Math.round(revenue / orderCount) : 0,
    grossProfit: revenue - costTotal,
    discount,
  };
}

export async function getSalesSeries(
  db: D1Database,
  workspaceId: number,
  fromYmd: string,
  toYmd: string,
  bucket: 'day' | 'month',
) {
  const { startUtc, endUtc } = vnDayRangeToUtc(fromYmd, toYmd);
  const fmt = bucket === 'month' ? '%Y-%m' : '%Y-%m-%d';
  const rows = await db
    .prepare(
      `SELECT strftime(?, datetime(created_at, '+7 hours')) AS label,
              COALESCE(SUM(total), 0) AS revenue,
              COALESCE(SUM(total - cost_total), 0) AS gross_profit
       FROM sales_orders
       WHERE workspace_id = ? AND status = 'done' AND created_at >= ? AND created_at < ?
       GROUP BY label
       ORDER BY label ASC`,
    )
    .bind(fmt, workspaceId, startUtc, endUtc)
    .all<{ label: string; revenue: number; gross_profit: number }>();

  return rows.results.map((r) => ({
    label: r.label,
    revenue: Number(r.revenue),
    grossProfit: Number(r.gross_profit),
  }));
}

export async function getPaymentBreakdown(
  db: D1Database,
  workspaceId: number,
  fromYmd: string,
  toYmd: string,
) {
  const { startUtc, endUtc } = vnDayRangeToUtc(fromYmd, toYmd);
  const rows = await db
    .prepare(
      `SELECT payment_method, COALESCE(SUM(total), 0) AS total
       FROM sales_orders
       WHERE workspace_id = ? AND status = 'done' AND created_at >= ? AND created_at < ?
       GROUP BY payment_method`,
    )
    .bind(workspaceId, startUtc, endUtc)
    .all<{ payment_method: 'cash' | 'transfer'; total: number }>();

  const cash = Number(rows.results.find((r) => r.payment_method === 'cash')?.total ?? 0);
  const transfer = Number(rows.results.find((r) => r.payment_method === 'transfer')?.total ?? 0);
  return [
    { method: 'cash' as const, label: 'Tiền mặt', amount: cash },
    { method: 'transfer' as const, label: 'Chuyển khoản', amount: transfer },
  ];
}

export async function getTopProducts(
  db: D1Database,
  workspaceId: number,
  fromYmd: string,
  toYmd: string,
  by: 'revenue' | 'qty',
  limit: number,
) {
  const { startUtc, endUtc } = vnDayRangeToUtc(fromYmd, toYmd);
  const orderCol = by === 'qty' ? 'qty_sold DESC' : 'revenue DESC';
  const rows = await db
    .prepare(
      `SELECT l.product_id, l.sku, l.name, l.unit,
              SUM(l.qty) AS qty_sold,
              SUM(l.line_discount) AS discount,
              SUM(l.line_total - l.line_discount) AS revenue,
              SUM((l.line_total - l.line_discount) - (l.qty * l.unit_cost)) AS gross_profit
       FROM sales_order_lines l
       JOIN sales_orders o ON o.id = l.order_id
       WHERE o.workspace_id = ? AND o.status = 'done' AND o.created_at >= ? AND o.created_at < ?
       GROUP BY l.product_id, l.sku, l.name, l.unit
       ORDER BY ${orderCol}, l.name COLLATE NOCASE ASC
       LIMIT ?`,
    )
    .bind(workspaceId, startUtc, endUtc, limit)
    .all<{
      product_id: number;
      sku: string;
      name: string;
      unit: string;
      qty_sold: number;
      discount: number;
      revenue: number;
      gross_profit: number;
    }>();

  return rows.results.map((r) => ({
    productId: r.product_id,
    sku: r.sku,
    name: r.name,
    unit: r.unit,
    qtySold: Number(r.qty_sold),
    discount: Number(r.discount),
    revenue: Number(r.revenue),
    grossProfit: Number(r.gross_profit),
  }));
}

export async function getOnboardingProgress(db: D1Database, workspaceId: number) {
  const row = await db
    .prepare(
      `SELECT
         (SELECT COUNT(*) FROM products WHERE workspace_id = ?) AS products_cnt,
         (SELECT COUNT(*) FROM stock_docs WHERE workspace_id = ? AND type = 'in') AS in_docs_cnt,
         (SELECT COUNT(*) FROM sales_orders WHERE workspace_id = ? AND status = 'done') AS orders_cnt`,
    )
    .bind(workspaceId, workspaceId, workspaceId)
    .first<{ products_cnt: number; in_docs_cnt: number; orders_cnt: number }>();
  return {
    hasProduct: Number(row?.products_cnt ?? 0) > 0,
    hasStockIn: Number(row?.in_docs_cnt ?? 0) > 0,
    hasOrder: Number(row?.orders_cnt ?? 0) > 0,
  };
}
