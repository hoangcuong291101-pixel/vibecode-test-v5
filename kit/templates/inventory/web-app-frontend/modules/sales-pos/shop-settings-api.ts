import type { z } from 'zod';
import { request, requestJson } from '../../core/api/client';
import { updateShopSettingsSchema } from 'backend/contract';

export type ShopSettings = {
  address: string;
  phone: string;
  receiptFooter: string;
  receiptSize: 'a5' | 'k80';
  updatedAt: string;
};

export const getShopSettings = (workspaceId: number) =>
  request<ShopSettings>('GET', '/shop-settings', undefined, { workspaceId });

export const updateShopSettings = (workspaceId: number, input: z.input<typeof updateShopSettingsSchema>) =>
  requestJson<ShopSettings>('PATCH', '/shop-settings', updateShopSettingsSchema, input, { workspaceId });
