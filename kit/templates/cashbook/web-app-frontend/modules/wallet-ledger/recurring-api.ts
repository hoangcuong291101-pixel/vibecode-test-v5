import { createRecurringSchema, updateRecurringSchema } from 'backend/contract';
import type { CreateRecurringInput, UpdateRecurringInput } from 'backend/contract';
import { request, requestJson } from '../../core/api/client';
import type { Ok, RecurringRule } from '../../core/api/cashbook-types';

export const listRecurring = () => request<{ items: RecurringRule[] }>('GET', '/recurring');

export const createRecurring = (input: CreateRecurringInput) =>
  requestJson<{ rule: RecurringRule; created: number }>('POST', '/recurring', createRecurringSchema, input);

export const updateRecurring = (id: number, input: UpdateRecurringInput) =>
  requestJson<RecurringRule>('PATCH', `/recurring/${id}`, updateRecurringSchema, input);

export const deleteRecurring = (id: number) => request<Ok>('DELETE', `/recurring/${id}`);

export const runRecurring = () => request<{ created: number; from: string; to: string }>('POST', '/recurring/run');
