import { createTransactionSchema, updateTransactionSchema } from 'backend/contract';
import type { CreateTransactionInput, UpdateTransactionInput } from 'backend/contract';
import { request, requestJson } from '../../core/api/client';
import { downloadTransactionsCsvFile } from '../../core/api/download';
import type { Ok, Page, Transaction } from '../../core/api/cashbook-types';

export type TransactionListResponse = Page<Transaction> & {
  totals: { income: number; expense: number; net: number };
};

export function buildTransactionQuery(params: Record<string, string | number | undefined>) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== '') qs.set(k, String(v));
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

export const listTransactions = (params: Record<string, string | number | undefined>) =>
  request<TransactionListResponse>('GET', `/transactions${buildTransactionQuery(params)}`);

export const getTransaction = (id: number) => request<Transaction>('GET', `/transactions/${id}`);

export const createTransaction = (input: CreateTransactionInput) =>
  requestJson<Transaction>('POST', '/transactions', createTransactionSchema, input);

export const updateTransaction = (id: number, input: UpdateTransactionInput) =>
  requestJson<Transaction>('PATCH', `/transactions/${id}`, updateTransactionSchema, input);

export const deleteTransaction = (id: number) => request<Ok>('DELETE', `/transactions/${id}`);

export async function downloadTransactionsCsv(params: Record<string, string | number | undefined>): Promise<number> {
  return downloadTransactionsCsvFile(`/api/transactions/export${buildTransactionQuery(params)}`);
}
