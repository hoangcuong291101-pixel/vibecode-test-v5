import type { z } from 'zod';
import { request, requestJson, toQuery } from '../../core/api/client';
import { createCustomerSchema, updateCustomerSchema } from 'backend/contract';

export type CustomerItem = {
  id: number;
  name: string;
  phone: string;
  note: string;
  orderCount: number;
  totalSpent: number;
  lastOrderAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type CustomerDetail = CustomerItem & {
  recentOrders: Array<{
    id: number;
    code: string;
    createdAt: string;
    itemCount: number;
    total: number;
    status: 'done' | 'cancelled';
  }>;
};

export type CustomerListResponse = {
  items: CustomerItem[];
  page: number;
  pageSize: number;
  total: number;
};

export const listCustomers = (
  workspaceId: number,
  params: { q?: string; sort?: 'spent' | 'recent' | 'name'; page?: number; limit?: number } = {},
) => request<CustomerListResponse>('GET', `/customers${toQuery(params)}`, undefined, { workspaceId });

export const getCustomer = (workspaceId: number, id: number) =>
  request<CustomerDetail>('GET', `/customers/${id}`, undefined, { workspaceId });

export const createCustomer = (workspaceId: number, input: z.input<typeof createCustomerSchema>) =>
  requestJson<CustomerItem>('POST', '/customers', createCustomerSchema, input, { workspaceId });

export const updateCustomer = (workspaceId: number, id: number, input: z.input<typeof updateCustomerSchema>) =>
  requestJson<CustomerItem>('PATCH', `/customers/${id}`, updateCustomerSchema, input, { workspaceId });

export const deleteCustomer = (workspaceId: number, id: number) =>
  request<{ ok: boolean }>('DELETE', `/customers/${id}`, undefined, { workspaceId });
