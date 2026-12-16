// Money rules and wallet colours used by several cashbook modules (pure: also exported through contract.ts).
import { z } from 'zod';

export const MAX_MONEY = 999_999_999_999;

export function positiveMoneySchema(label = 'Số tiền') {
  return z
    .number({ error: `${label} không hợp lệ.` })
    .refine((v) => Number.isSafeInteger(v), `${label} không hợp lệ.`)
    .refine((v) => v > 0, `${label} phải lớn hơn 0.`)
    .refine((v) => v <= MAX_MONEY, `${label} tối đa 999.999.999.999 đ.`);
}

export function nonNegativeMoneySchema(label = 'Số tiền') {
  return z
    .number({ error: `${label} không hợp lệ.` })
    .refine((v) => Number.isSafeInteger(v), `${label} không hợp lệ.`)
    .refine((v) => v >= 0, `${label} không hợp lệ.`)
    .refine((v) => v <= MAX_MONEY, `${label} tối đa 999.999.999.999 đ.`);
}

export function signedMoneySchema(label = 'Số tiền') {
  return z
    .number({ error: `${label} không hợp lệ.` })
    .refine((v) => Number.isSafeInteger(v), `${label} không hợp lệ.`)
    .refine((v) => v >= -MAX_MONEY, `${label} không hợp lệ.`)
    .refine((v) => v <= MAX_MONEY, `${label} tối đa 999.999.999.999 đ.`);
}

export const WALLET_COLORS = ['w1', 'w2', 'w3', 'w4', 'w5', 'w6', 'w7', 'w8'] as const;
export type WalletColor = (typeof WALLET_COLORS)[number];

// Money as written in server messages: 1234567 -> "1.234.567 đ".
export function formatMoneyText(n: number): string {
  return `${new Intl.NumberFormat('vi-VN').format(n)} đ`;
}
