import type { z } from 'zod';
import { request, requestJson, toQuery } from '../../core/api/client';
import {
  categorySchema,
  createProductSchema,
  supplierSchema,
  updateProductSchema,
  updateSupplierSchema,
} from 'backend/contract';

export type CategoryItem = {
  id: number;
  name: string;
  productCount: number;
};

export type SupplierItem = {
  id: number;
  name: string;
  phone: string;
  address: string;
  note: string;
};

export type ProductItem = {
  id: number;
  sku: string;
  name: string;
  unit: string;
  categoryId: number | null;
  categoryName: string | null;
  salePrice: number;
  costPrice?: number;
  lowStockThreshold: number;
  stockQty: number;
  active: boolean;
  note: string;
};

export type ProductListResponse = {
  items: ProductItem[];
  page: number;
  pageSize: number;
  total: number;
  totalStockValue?: number;
};

export const listCategories = (workspaceId: number) =>
  request<{ items: CategoryItem[] }>('GET', '/categories', undefined, { workspaceId }).then((r) => r.items);

export const createCategory = (workspaceId: number, input: z.input<typeof categorySchema>) =>
  requestJson<CategoryItem>('POST', '/categories', categorySchema, input, { workspaceId });

export const updateCategory = (workspaceId: number, id: number, input: z.input<typeof categorySchema>) =>
  requestJson<CategoryItem>('PATCH', `/categories/${id}`, categorySchema, input, { workspaceId });

export const deleteCategory = (workspaceId: number, id: number) =>
  request<{ ok: boolean }>('DELETE', `/categories/${id}`, undefined, { workspaceId });

export const listSuppliers = (workspaceId: number, q = '') =>
  request<{ items: SupplierItem[] }>('GET', `/suppliers${toQuery({ q })}`, undefined, { workspaceId }).then(
    (r) => r.items,
  );

export const createSupplier = (workspaceId: number, input: z.input<typeof supplierSchema>) =>
  requestJson<SupplierItem>('POST', '/suppliers', supplierSchema, input, { workspaceId });

export const updateSupplier = (workspaceId: number, id: number, input: z.input<typeof updateSupplierSchema>) =>
  requestJson<SupplierItem>('PATCH', `/suppliers/${id}`, updateSupplierSchema, input, { workspaceId });

export const deleteSupplier = (workspaceId: number, id: number) =>
  request<{ ok: boolean }>('DELETE', `/suppliers/${id}`, undefined, { workspaceId });

export const listProducts = (
  workspaceId: number,
  params: { q?: string; categoryId?: number; status?: string; stock?: string; page?: number; limit?: number } = {},
) => request<ProductListResponse>('GET', `/products${toQuery(params)}`, undefined, { workspaceId });

export const getProduct = (workspaceId: number, id: number) =>
  request<ProductItem>('GET', `/products/${id}`, undefined, { workspaceId });

export const createProduct = (workspaceId: number, input: z.input<typeof createProductSchema>) =>
  requestJson<ProductItem>('POST', '/products', createProductSchema, input, { workspaceId });

export const updateProduct = (workspaceId: number, id: number, input: z.input<typeof updateProductSchema>) =>
  requestJson<ProductItem>('PATCH', `/products/${id}`, updateProductSchema, input, { workspaceId });
