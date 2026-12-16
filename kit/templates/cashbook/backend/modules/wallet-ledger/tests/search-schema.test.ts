import { describe, expect, it } from 'vitest';
import { parseOptionalId, parsePage, searchQuerySchema, searchTermSchema } from '../search.schema';
import { INVALID, firstError, times } from '../../../core/tests/support/first-error';

describe('search schemas & helpers', () => {
  it('searchTermSchema trims, defaults to empty string, and enforces max 100 codepoints', () => {
    expect(searchTermSchema.parse(undefined)).toBe('');
    expect(searchTermSchema.parse('  cà phê  ')).toBe('cà phê');
    expect(firstError(searchTermSchema, times('ă', 100))).toBeNull();
    expect(firstError(searchTermSchema, times('a', 101))).toBe('Từ khoá tìm kiếm tối đa 100 ký tự.');
    expect(firstError(searchTermSchema, 123)).toBe(INVALID);
  });

  it('searchQuerySchema wraps q and rejects non-object', () => {
    expect(searchQuerySchema.parse({})).toEqual({ q: '' });
    expect(searchQuerySchema.parse({ q: '  lương ' })).toEqual({ q: 'lương' });
    expect(firstError(searchQuerySchema, null)).toBe(INVALID);
  });

  it('parsePage parses valid positive integers and falls back to 1', () => {
    expect(parsePage('1')).toBe(1);
    expect(parsePage('25')).toBe(25);
    expect(parsePage('9999999999')).toBe(9999999999);
    for (const bad of [null, undefined, '', '0', '02', '-1', '1.5', 'abc', '10000000000']) {
      expect(parsePage(bad)).toBe(1);
    }
  });

  it('re-exports parseOptionalId', () => {
    expect(parseOptionalId('7')).toBe(7);
    expect(parseOptionalId('0')).toBeUndefined();
  });
});
