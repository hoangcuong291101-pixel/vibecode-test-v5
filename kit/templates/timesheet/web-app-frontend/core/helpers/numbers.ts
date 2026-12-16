import { parseDecimal, parseMoney } from 'backend/contract';

// What a box holds, for the shared zod schemas: empty → undefined ("Vui lòng nhập…"), unreadable → NaN ("… không hợp lệ.").
export const moneyValue = (raw: string): number | undefined => (raw.trim() === '' ? undefined : parseMoney(raw) ?? Number.NaN);
// "1,5" and "1.5" both read as 1.5.
export const numberValue = (raw: string): number | undefined => (raw.trim() === '' ? undefined : parseDecimal(raw) ?? Number.NaN);
