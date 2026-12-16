// Layer 1: specs/SPEC.md "Luật dữ liệu" Examples for search terms and list filters.
import { describe, expect, it } from 'vitest';
import { parseOptionalId, parsePage, searchQuerySchema, searchTermSchema } from '../search.schema';
import { firstError, times } from '../../../core/tests/support/first-error';

const TERM_LONG = 'Từ khoá tìm kiếm tối đa 100 ký tự.';

describe('search term', () => {
  it.each([[' băng rôn ', 'băng rôn'], ['bang ron', 'bang ron'], [times('🧪', 100), times('🧪', 100)], [` ${times('x', 100)} `, times('x', 100)]])('%j is accepted as %j', (raw, term) => {
    expect(searchTermSchema.parse(raw)).toBe(term);
  });
  it.each([times('x', 101), times('🧪', 101)])('101 code points after trim → %s', (raw) => {
    expect(firstError(searchTermSchema, raw)).toBe(TERM_LONG);
    expect(firstError(searchQuerySchema, { q: raw })).toBe(TERM_LONG);
  });
  it.each(['', '   ', undefined])('%j → empty term', (raw) => {
    expect(searchTermSchema.parse(raw)).toBe('');
  });
});

describe('list filters fall back instead of failing', () => {
  it('status', () => {
    expect(parseOptionalId('42')).toBe(42);
    for (const raw of ['other', '', undefined, null, 'DONE']) {
      expect(parseOptionalId(raw)).toBeUndefined();
    }
  });
  it('ids and pages', () => {
    expect(parseOptionalId('1')).toBe(1);
    for (const raw of ['-1', 'abc', '0', '']) expect(parseOptionalId(raw)).toBeUndefined();
    expect(parsePage('2')).toBe(2);
    for (const raw of ['0', 'abc']) expect(parsePage(raw)).toBe(1);
  });
});

