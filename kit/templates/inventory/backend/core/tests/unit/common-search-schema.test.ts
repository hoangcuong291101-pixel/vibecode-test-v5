import { describe, expect, it } from 'vitest';
import {
  hasUpdate,
  parseOptionalId,
  positiveIdSchema,
  requiredText,
  UPDATE_EMPTY,
} from '../../pure/common';
import { parsePage, searchQuerySchema, searchTermSchema } from '../../pure/common';
import { INVALID_DATA } from '../../pure/utils/errors';
import { firstError } from '../support/first-error';

describe('common schema helpers', () => {
  it('validates requiredText trimming and grapheme length', () => {
    const schema = requiredText(5, 'Trống', 'Quá dài');
    expect(schema.parse('  abc  ')).toBe('abc');
    expect(schema.parse('🌱'.repeat(5))).toBe('🌱'.repeat(5));
    expect(firstError(schema, '   ')).toBe('Trống');
    expect(firstError(schema, 123)).toBe('Trống');
    expect(firstError(schema, 'abcdef')).toBe('Quá dài');
    expect(firstError(schema, '🌱'.repeat(6))).toBe('Quá dài');
  });

  it('validates positiveIdSchema for safe positive integers only', () => {
    const schema = positiveIdSchema('ID sai');
    expect(schema.safeParse(1).success).toBe(true);
    expect(schema.safeParse(Number.MAX_SAFE_INTEGER).success).toBe(true);
    expect(firstError(schema, 0)).toBe('ID sai');
    expect(firstError(schema, -5)).toBe('ID sai');
    expect(firstError(schema, 1.5)).toBe('ID sai');
    expect(firstError(schema, '1')).toBe('ID sai');
    expect(firstError(schema, Number.MAX_SAFE_INTEGER + 1)).toBe('ID sai');
    expect(firstError(positiveIdSchema(), 0)).toBe(INVALID_DATA);
  });

  it('parses optional positive IDs from query strings', () => {
    expect(parseOptionalId(undefined)).toBeUndefined();
    expect(parseOptionalId(null)).toBeUndefined();
    expect(parseOptionalId('')).toBeUndefined();
    expect(parseOptionalId('0')).toBeUndefined();
    expect(parseOptionalId('-1')).toBeUndefined();
    expect(parseOptionalId('01')).toBeUndefined();
    expect(parseOptionalId('12abc')).toBeUndefined();
    expect(parseOptionalId('9'.repeat(17))).toBeUndefined();
    expect(parseOptionalId('9007199254740992')).toBeUndefined(); // > MAX_SAFE_INTEGER
    expect(parseOptionalId('1')).toBe(1);
    expect(parseOptionalId('42')).toBe(42);
  });

  it('detects whether an update payload has at least one defined field', () => {
    expect(UPDATE_EMPTY).toBe('Không có thông tin nào để cập nhật.');
    expect(hasUpdate({})).toBe(false);
    expect(hasUpdate({ a: undefined, b: undefined })).toBe(false);
    expect(hasUpdate({ a: null })).toBe(true);
    expect(hasUpdate({ a: '' })).toBe(true);
    expect(hasUpdate({ a: false })).toBe(true);
    expect(hasUpdate({ a: 0 })).toBe(true);
  });
});

describe('search schemas & pagination', () => {
  it('validates searchTermSchema and searchQuerySchema', () => {
    expect(searchTermSchema.parse(undefined)).toBe('');
    expect(searchTermSchema.parse('  cà phê  ')).toBe('cà phê');
    expect(searchTermSchema.safeParse('a'.repeat(100)).success).toBe(true);
    expect(firstError(searchTermSchema, 'a'.repeat(101))).toBe('Từ khoá tìm kiếm tối đa 100 ký tự.');
    expect(firstError(searchTermSchema, 123)).toBe(INVALID_DATA);

    expect(searchQuerySchema.parse({})).toEqual({ q: '' });
    expect(searchQuerySchema.parse({ q: '  trà  ' })).toEqual({ q: 'trà' });
    expect(firstError(searchQuerySchema, { q: 'x'.repeat(101) })).toBe('Từ khoá tìm kiếm tối đa 100 ký tự.');
  });

  it('parses page numbers with fallback to 1', () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage(null)).toBe(1);
    expect(parsePage('')).toBe(1);
    expect(parsePage('0')).toBe(1);
    expect(parsePage('-3')).toBe(1);
    expect(parsePage('01')).toBe(1);
    expect(parsePage('abc')).toBe(1);
    expect(parsePage('1'.repeat(11))).toBe(1);
    expect(parsePage('1')).toBe(1);
    expect(parsePage('5')).toBe(5);
    expect(parsePage('9999999999')).toBe(9999999999);
  });
});
