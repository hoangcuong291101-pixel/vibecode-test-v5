import { request } from '../../core/api/client';
import type { OverviewReport, SummaryReport } from '../../core/api/cashbook-types';

export const getOverviewReport = () => request<OverviewReport>('GET', '/reports/overview');

export function getSummaryReport(params: { month?: string; from?: string; to?: string; kind?: 'income' | 'expense' }) {
  const qs = new URLSearchParams();
  if (params.month) qs.set('month', params.month);
  if (params.from) qs.set('from', params.from);
  if (params.to) qs.set('to', params.to);
  if (params.kind) qs.set('kind', params.kind);
  const s = qs.toString();
  return request<SummaryReport>('GET', s ? `/reports/summary?${s}` : '/reports/summary');
}
