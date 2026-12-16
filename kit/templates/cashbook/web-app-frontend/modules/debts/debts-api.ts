import { createDebtSchema, createPaymentSchema, updateDebtSchema } from 'backend/contract';
import type { CreateDebtInput, CreatePaymentInput, UpdateDebtInput } from 'backend/contract';
import { request, requestJson } from '../../core/api/client';
import type { Debt, DebtDetail, Ok } from '../../core/api/cashbook-types';

export const listDebts = (params?: { kind?: string; status?: string }) => {
  const qs = new URLSearchParams();
  if (params?.kind) qs.set('kind', params.kind);
  if (params?.status) qs.set('status', params.status);
  const s = qs.toString();
  return request<{ items: Debt[]; totals: { lendRemaining: number; borrowRemaining: number; overdueCount: number } }>(
    'GET',
    s ? `/debts?${s}` : '/debts',
  );
};

export const getDebt = (id: number) => request<DebtDetail>('GET', `/debts/${id}`);

export const createDebt = (input: CreateDebtInput) =>
  requestJson<DebtDetail>('POST', '/debts', createDebtSchema, input);

export const updateDebt = (id: number, input: UpdateDebtInput) =>
  requestJson<DebtDetail>('PATCH', `/debts/${id}`, updateDebtSchema, input);

export const deleteDebt = (id: number) => request<Ok>('DELETE', `/debts/${id}`);

export const addDebtPayment = (debtId: number, input: CreatePaymentInput) =>
  requestJson<DebtDetail>('POST', `/debts/${debtId}/payments`, createPaymentSchema, input);

export const removeDebtPayment = (debtId: number, txId: number) =>
  request<DebtDetail>('DELETE', `/debts/${debtId}/payments/${txId}`);
