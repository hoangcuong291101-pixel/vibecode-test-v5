// Small query helpers shared by services: record ids, paging and accent-free search patterns.
import { BusinessError } from '../errors';
import { normalise } from '../utils/text';
import { parseOptionalId, parsePage, searchTermSchema } from '../pure/common';
import { parseInput } from './input';

export { parsePage };

export const PAGE_SIZE = 20;
export const FORBIDDEN = 'Bạn không có quyền làm việc này.';

export type Page<T> = { items: T[]; total: number; page: number; pageSize: number };

// Positive integers only; anything else cannot exist, so it is "not found" with the given message.
export function parseId(raw: string, notFound: string): number {
  const id = parseOptionalId(raw);
  if (id === undefined) throw new BusinessError(404, notFound);
  return id;
}

// The normalised search term, or null when there is none. Repositories match it with instr(): D1 refuses
// LIKE patterns over 50 bytes, so a LIKE pattern would fail for the 100-character terms the schema allows.
export function parseSearchTerm(raw: string | undefined): string | null {
  const search = parseInput(searchTermSchema, raw);
  return search === '' ? null : normalise(search);
}
