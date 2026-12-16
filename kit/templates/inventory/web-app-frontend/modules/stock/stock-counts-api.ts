import type { z } from 'zod';
import { request, requestJson, toQuery } from '../../core/api/client';
import {
  addStockCountLinesSchema,
  createStockCountSchema,
  saveStockCountLinesSchema,
  updateStockCountSchema,
} from 'backend/contract';

export type StockCountItem = {
  id: number;
  code: string;
  status: 'draft' | 'balanced' | 'cancelled';
  note: string;
  lineCount: number;
  countedCount: number;
  plusQty: number;
  minusQty: number;
  diffValue?: number;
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
  unitCost?: number;
  diffValue?: number | null;
};

export type StockCountDetail = StockCountItem & {
  lines: StockCountLine[];
  inDoc: { id: number; code: string } | null;
  outDoc: { id: number; code: string } | null;
};

export const listStockCounts = (workspaceId: number, params: { status?: string; page?: number } = {}) =>
  request<{ items: StockCountItem[]; page: number; pageSize: number; total: number }>(
    'GET',
    `/stock-counts${toQuery(params)}`,
    undefined,
    { workspaceId },
  );

export const getStockCount = (workspaceId: number, id: number) =>
  request<StockCountDetail>('GET', `/stock-counts/${id}`, undefined, { workspaceId });

export const createStockCount = (workspaceId: number, input: z.input<typeof createStockCountSchema>) =>
  requestJson<StockCountDetail>('POST', '/stock-counts', createStockCountSchema, input, { workspaceId });

export const updateStockCountNote = (workspaceId: number, id: number, note: string) =>
  requestJson<StockCountDetail>('PATCH', `/stock-counts/${id}`, updateStockCountSchema, { note }, { workspaceId });

export const addStockCountLines = (workspaceId: number, id: number, input: z.input<typeof addStockCountLinesSchema>) =>
  requestJson<StockCountDetail>('POST', `/stock-counts/${id}/lines`, addStockCountLinesSchema, input, { workspaceId });

export const saveStockCountLines = (workspaceId: number, id: number, input: z.input<typeof saveStockCountLinesSchema>) =>
  requestJson<StockCountDetail>('PUT', `/stock-counts/${id}/lines`, saveStockCountLinesSchema, input, { workspaceId });

export const removeStockCountLine = (workspaceId: number, id: number, productId: number) =>
  request<StockCountDetail>('DELETE', `/stock-counts/${id}/lines/${productId}`, undefined, { workspaceId });

export const balanceStockCount = (workspaceId: number, id: number) =>
  request<StockCountDetail>('POST', `/stock-counts/${id}/balance`, {}, { workspaceId });

export const cancelStockCount = (workspaceId: number, id: number) =>
  request<StockCountDetail>('POST', `/stock-counts/${id}/cancel`, {}, { workspaceId });
