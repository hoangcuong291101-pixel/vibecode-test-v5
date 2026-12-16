import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';

export const searchTermSchema = z.string({ error: INVALID_DATA }).trim()
  .refine((term) => lengthOf(term) <= 100, 'Từ khoá tìm kiếm tối đa 100 ký tự.')
  .default('');

export const searchQuerySchema = z.object({ q: searchTermSchema }, { error: INVALID_DATA });

// Old URLs and manually entered queries fall back to the first page or omit the filter.
export function parsePage(raw: string | null | undefined): number {
  return raw && /^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : 1;
}

export { parseOptionalId } from '../../core/pure/common';
