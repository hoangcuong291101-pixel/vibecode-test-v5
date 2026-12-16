import { createWalletSchema, updateWalletSchema } from 'backend/contract';
import type { CreateWalletInput, UpdateWalletInput } from 'backend/contract';
import { request, requestJson } from '../../core/api/client';
import type { Ok, Wallet } from '../../core/api/cashbook-types';

export const listWallets = (includeGoals = false) =>
  request<{ items: Wallet[]; totalBalance: number; goalsBalance: number }>(
    'GET',
    includeGoals ? '/wallets?includeGoals=1' : '/wallets',
  );

export const createWallet = (input: CreateWalletInput) =>
  requestJson<Wallet>('POST', '/wallets', createWalletSchema, input);

export const updateWallet = (id: number, input: UpdateWalletInput) =>
  requestJson<Wallet>('PATCH', `/wallets/${id}`, updateWalletSchema, input);

export const deleteWallet = (id: number) => request<Ok>('DELETE', `/wallets/${id}`);
