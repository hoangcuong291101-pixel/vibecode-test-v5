import { z } from 'zod';
import { INVALID_DATA } from './utils/errors';
import { lengthOf } from './utils/text';

export const UPDATE_EMPTY = 'Không có thông tin nào để cập nhật.';

export function requiredText(max: number, empty: string, tooLong: string) {
  return z.string({ error: empty }).trim().min(1, empty).refine((value) => lengthOf(value) <= max, tooLong);
}

export function positiveIdSchema(message = INVALID_DATA) {
  return z.number({ error: message }).refine((id) => Number.isSafeInteger(id) && id > 0, message);
}

export function parseOptionalId(raw: string | null | undefined): number | undefined {
  if (!raw || !/^[1-9]\d{0,15}$/.test(raw)) return undefined;
  const id = Number(raw);
  return Number.isSafeInteger(id) ? id : undefined;
}

export function hasUpdate(input: object): boolean {
  return Object.values(input).some((value) => value !== undefined);
}

export const searchTermSchema = z.string({ error: INVALID_DATA }).trim()
  .refine((term) => lengthOf(term) <= 100, 'Từ khoá tìm kiếm tối đa 100 ký tự.')
  .default('');

export const searchQuerySchema = z.object({ q: searchTermSchema }, { error: INVALID_DATA });

export function parsePage(raw: string | null | undefined): number {
  return raw && /^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : 1;
}
