import { request, toQuery } from '../../core/api/client';

export type PeriodInfo = {
  from: string;
  to: string;
  prevFrom: string;
  prevTo: string;
  days: number;
  bucket: 'day' | 'month';
  previousLabel: string;
};

export type KpiSummary = {
  revenue: number;
  orderCount: number;
  avgOrder: number;
  grossProfit?: number;
  discount: number;
};

export type SeriesPoint = {
  label: string;
  revenue: number;
  grossProfit?: number;
};

export type PaymentItem = {
  method: 'cash' | 'transfer';
  label: string;
  amount: number;
};

export type TopProductItem = {
  productId: number;
  sku: string;
  name: string;
  unit: string;
  qtySold: number;
  discount: number;
  revenue: number;
  grossProfit?: number;
};

export type DashboardResponse = {
  period: PeriodInfo;
  kpi: KpiSummary;
  previous: KpiSummary;
  series: SeriesPoint[];
  payments: PaymentItem[];
  topProducts: TopProductItem[];
  lowStock: Array<{ id: number; sku: string; name: string; unit: string; stockQty: number; lowStockThreshold: number }>;
  recentOrders: Array<{ id: number; code: string; total: number; status: 'done' | 'cancelled'; customerName: string; createdAt: string }>;
  onboarding: { hasProduct: boolean; hasStockIn: boolean; hasOrder: boolean };
};

export const getDashboard = (workspaceId: number, from?: string, to?: string) =>
  request<DashboardResponse>('GET', `/dashboard${toQuery({ from, to })}`, undefined, { workspaceId });

export const getSalesReport = (workspaceId: number, from?: string, to?: string) =>
  request<{ period: PeriodInfo; kpi: KpiSummary; previous: KpiSummary; series: SeriesPoint[]; payments: PaymentItem[] }>(
    'GET',
    `/reports/sales${toQuery({ from, to })}`,
    undefined,
    { workspaceId },
  );

export const getTopProductsReport = (
  workspaceId: number,
  params: { from?: string; to?: string; by?: 'revenue' | 'qty'; limit?: number } = {},
) =>
  request<{ period: PeriodInfo; items: TopProductItem[] }>(
    'GET',
    `/reports/top-products${toQuery(params)}`,
    undefined,
    { workspaceId },
  );
