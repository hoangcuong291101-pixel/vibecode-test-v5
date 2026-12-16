import type { z } from 'zod';
import { request, requestJson, toQuery } from '../../core/api/client';
import { downloadCsvFile } from '../../core/api/download';
import { cancelStockDocSchema, createStockDocSchema } from 'backend/contract';

export type StockDocItem = {
  id: number;
  code: string;
  type: 'in' | 'out';
  reason: string;
  status: 'done' | 'cancelled';
  supplier: { id: number; name: string } | null;
  note: string;
  lineCount: number;
  totalCost?: number;
  createdBy: string;
  createdAt: string;
  cancelledAt: string | null;
  cancelledBy: string | null;
  cancelReason: string;
};

export type StockDocDetail = Omit<StockDocItem, 'lineCount'> & {
  lines: Array<{
    productId: number;
    sku: string;
    name: string;
    unit: string;
    qty: number;
    unitCost?: number;
  }>;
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

export type LowStockItem = {
  id: number;
  sku: string;
  name: string;
  unit: string;
  stockQty: number;
  lowStockThreshold: number;
};

export const listStockDocs = (
  workspaceId: number,
  params: { type?: 'in' | 'out'; status?: string; q?: string; from?: string; to?: string; page?: number } = {},
) =>
  request<{ items: StockDocItem[]; page: number; pageSize: number; total: number }>(
    'GET',
    `/stock-docs${toQuery(params)}`,
    undefined,
    { workspaceId },
  );

export const getStockDoc = (workspaceId: number, id: number) =>
  request<StockDocDetail>('GET', `/stock-docs/${id}`, undefined, { workspaceId });

export const createStockDoc = (workspaceId: number, input: z.input<typeof createStockDocSchema>) =>
  requestJson<StockDocDetail>('POST', '/stock-docs', createStockDocSchema, input, { workspaceId });

export const cancelStockDoc = (workspaceId: number, id: number, reason = '') =>
  requestJson<StockDocDetail>('POST', `/stock-docs/${id}/cancel`, cancelStockDocSchema, { reason }, { workspaceId });

export const listStockMovements = (
  workspaceId: number,
  params: { productId?: number; from?: string; to?: string; page?: number } = {},
) =>
  request<{ items: StockMovementItem[]; page: number; pageSize: number; total: number }>(
    'GET',
    `/stock/movements${toQuery(params)}`,
    undefined,
    { workspaceId },
  );

export const getLowStock = (workspaceId: number) =>
  request<{ items: LowStockItem[]; outCount: number; lowCount: number }>('GET', '/stock/low', undefined, {
    workspaceId,
  });

export async function downloadStockCsv(workspaceId: number): Promise<void> {
  const day = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await downloadCsvFile('/api/stock/export.csv', workspaceId, `ton-kho-${day}.csv`);
}
