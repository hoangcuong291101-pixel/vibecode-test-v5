import { can, requirePermission } from '../../core/helpers/shop-roles';
import type { WorkspaceRole } from '../../core/helpers/shop-roles';
import { resolvePeriod } from './period';
import {
  getKpiSummary,
  getOnboardingProgress,
  getPaymentBreakdown,
  getSalesSeries,
  getTopProducts,
} from './reports.repo';
import { listLowStockProducts } from '../stock/index';
import { listOrders } from '../sales-pos/index';

export async function getDashboard(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  rawFrom?: string,
  rawTo?: string,
) {
  const period = resolvePeriod(rawFrom, rawTo);
  const isOwner = can(role, 'cost.view');

  const [kpi, prevKpi, series, payments, topProducts, lowStock, recentOrders, onboarding] = await Promise.all([
    getKpiSummary(db, workspaceId, period.from, period.to),
    getKpiSummary(db, workspaceId, period.prevFrom, period.prevTo),
    getSalesSeries(db, workspaceId, period.from, period.to, period.bucket),
    getPaymentBreakdown(db, workspaceId, period.from, period.to),
    getTopProducts(db, workspaceId, period.from, period.to, 'revenue', 10),
    listLowStockProducts(db, workspaceId),
    listOrders(db, workspaceId, { page: 1, pageSize: 5 }),
    getOnboardingProgress(db, workspaceId),
  ]);

  return {
    period,
    kpi: isOwner
      ? kpi
      : { revenue: kpi.revenue, orderCount: kpi.orderCount, avgOrder: kpi.avgOrder, discount: kpi.discount },
    previous: isOwner
      ? prevKpi
      : {
          revenue: prevKpi.revenue,
          orderCount: prevKpi.orderCount,
          avgOrder: prevKpi.avgOrder,
          discount: prevKpi.discount,
        },
    series: series.map((s) => (isOwner ? s : { label: s.label, revenue: s.revenue })),
    payments,
    topProducts: topProducts.map((p) => {
      if (isOwner) return p;
      const { grossProfit: _g, ...rest } = p;
      return rest;
    }),
    lowStock: lowStock.items.slice(0, 8),
    recentOrders: recentOrders.items.map((o) => ({
      id: o.id,
      code: o.code,
      total: o.total,
      status: o.status,
      customerName: o.customerName,
      createdAt: o.createdAt,
    })),
    onboarding,
  };
}

export async function getSalesReport(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  rawFrom?: string,
  rawTo?: string,
  rawBucket?: string,
) {
  requirePermission(role, 'report.view');
  const period = resolvePeriod(rawFrom, rawTo);
  const bucket = rawBucket === 'month' || rawBucket === 'day' ? rawBucket : period.bucket;

  const [kpi, prevKpi, series, payments] = await Promise.all([
    getKpiSummary(db, workspaceId, period.from, period.to),
    getKpiSummary(db, workspaceId, period.prevFrom, period.prevTo),
    getSalesSeries(db, workspaceId, period.from, period.to, bucket),
    getPaymentBreakdown(db, workspaceId, period.from, period.to),
  ]);

  return {
    period: { ...period, bucket },
    kpi,
    previous: prevKpi,
    series,
    payments,
  };
}

export async function getTopProductsReport(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  opts: { from?: string; to?: string; by?: 'revenue' | 'qty'; limit?: number },
) {
  requirePermission(role, 'report.view');
  const period = resolvePeriod(opts.from, opts.to);
  const limit = opts.limit && opts.limit >= 1 && opts.limit <= 50 ? opts.limit : 10;
  const items = await getTopProducts(db, workspaceId, period.from, period.to, opts.by ?? 'revenue', limit);
  return { period, items };
}
