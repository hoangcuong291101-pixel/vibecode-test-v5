import { createCategorySchema, updateCategorySchema } from 'backend/contract';
import type { CategoryKind, CreateCategoryInput, UpdateCategoryInput } from 'backend/contract';
import { request, requestJson } from '../../core/api/client';
import type { Category, Ok } from '../../core/api/cashbook-types';

export const listCategories = (kind?: CategoryKind) =>
  request<{ items: Category[] }>('GET', kind ? `/categories?kind=${kind}` : '/categories');

export const createCategory = (input: CreateCategoryInput) =>
  requestJson<Category>('POST', '/categories', createCategorySchema, input);

export const updateCategory = (id: number, input: UpdateCategoryInput) =>
  requestJson<Category>('PATCH', `/categories/${id}`, updateCategorySchema, input);

export const deleteCategory = (id: number) => request<Ok>('DELETE', `/categories/${id}`);
