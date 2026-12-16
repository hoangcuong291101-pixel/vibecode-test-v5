import { copyBudgetSchema, upsertBudgetSchema } from 'backend/contract';
import type { UpsertBudgetInput } from 'backend/contract';
import { request, requestJson } from '../../core/api/client';
import type { BudgetItem, BudgetsMonthResponse, Ok } from '../../core/api/cashbook-types';

export const getBudgets = (month?: string) =>
  request<BudgetsMonthResponse>('GET', month ? `/budgets?month=${encodeURIComponent(month)}` : '/budgets');

export const upsertBudget = (input: UpsertBudgetInput) =>
  requestJson<BudgetItem>('PUT', '/budgets', upsertBudgetSchema, input);

export const deleteBudget = (id: number) => request<Ok>('DELETE', `/budgets/${id}`);

export const copyBudgets = (month: string) =>
  requestJson<{ copied: number }>('POST', '/budgets/copy', copyBudgetSchema, { month });
