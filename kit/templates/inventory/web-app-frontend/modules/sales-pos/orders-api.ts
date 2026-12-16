import type { z } from 'zod';
import { request, requestJson, toQuery } from '../../core/api/client';
import { cancelOrderSchema, createOrderSchema } from 'backend/contract';

export type OrderItem = {
  id: number;
  code: string;
  status: 'done' | 'cancelled';
  subtotal: number;
  discount: number;
  total: number;
  costTotal?: number;
  grossProfit?: number;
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

export type OrderDetail = Omit<OrderItem, 'lineCount'> & {
  lines: Array<{
    productId: number;
    sku: string;
    name: string;
    unit: string;
    qty: number;
    unitPrice: number;
    unitCost?: number;
    lineTotal: number;
    lineDiscount: number;
  }>;
};

export type OrderListResponse = {
  items: OrderItem[];
  page: number;
  pageSize: number;
  total: number;
  sumTotal: number;
};

export const listOrders = (
  workspaceId: number,
  params: { status?: string; q?: string; customerId?: number; from?: string; to?: string; page?: number } = {},
) => request<OrderListResponse>('GET', `/orders${toQuery(params)}`, undefined, { workspaceId });

export const getOrder = (workspaceId: number, id: number) =>
  request<OrderDetail>('GET', `/orders/${id}`, undefined, { workspaceId });

export const createOrder = (workspaceId: number, input: z.input<typeof createOrderSchema>) =>
  requestJson<OrderDetail>('POST', '/orders', createOrderSchema, input, { workspaceId });

export const cancelOrder = (workspaceId: number, id: number, reason: string) =>
  requestJson<OrderDetail>('POST', `/orders/${id}/cancel`, cancelOrderSchema, { reason }, { workspaceId });
