import { createGoalSchema, goalMoneySchema, updateGoalSchema } from 'backend/contract';
import type { CreateGoalInput, GoalMoneyInput, UpdateGoalInput } from 'backend/contract';
import { request, requestJson } from '../../core/api/client';
import type { Goal, GoalHistoryItem, Ok, Transaction } from '../../core/api/cashbook-types';

export const listGoals = () =>
  request<{ items: Goal[]; totals: { saved: number; target: number; active: number } }>('GET', '/goals');

export const createGoal = (input: CreateGoalInput) => requestJson<Goal>('POST', '/goals', createGoalSchema, input);

export const updateGoal = (id: number, input: UpdateGoalInput) =>
  requestJson<Goal>('PATCH', `/goals/${id}`, updateGoalSchema, input);

export const deleteGoal = (id: number) => request<Ok>('DELETE', `/goals/${id}`);

export const contributeGoal = (id: number, input: GoalMoneyInput) =>
  requestJson<{ goal: Goal; transaction: Transaction; justAchieved: boolean }>(
    'POST',
    `/goals/${id}/contribute`,
    goalMoneySchema,
    input,
  );

export const withdrawGoal = (id: number, input: GoalMoneyInput) =>
  requestJson<{ goal: Goal; transaction: Transaction; justAchieved: boolean }>(
    'POST',
    `/goals/${id}/withdraw`,
    goalMoneySchema,
    input,
  );

export const getGoalHistory = (id: number) => request<{ items: GoalHistoryItem[] }>('GET', `/goals/${id}/history`);
