import { describe, expect, it } from 'vitest';
import { parseId, parseSearchTerm } from '../../helpers/validation';
import { todayInVietnam, addDays } from '../../utils/dates';

describe('backend query helpers', () => {
  it('prepares an accent-insensitive term and keeps LIKE wildcard characters as plain text', () => {
    expect(parseSearchTerm('  Đỗ 50%_\\  ')).toBe('do 50%_\\');
    expect(parseSearchTerm('  ')).toBeNull();
    expect(() => parseSearchTerm('🧪'.repeat(101))).toThrow('Từ khoá tìm kiếm tối đa 100 ký tự.');
  });

  it('accepts positive path identifiers and rejects unknown shapes with the supplied message', () => {
    expect(parseId('123', 'not found')).toBe(123);
    expect(() => parseId('0', 'not found')).toThrow('not found');
    expect(() => parseId('1e3', 'not found')).toThrow('not found');
  });

  it('uses Vietnam calendar days and crosses a leap day', () => {
    expect(todayInVietnam(new Date('2026-12-10T17:00:00Z'))).toBe('2026-12-11');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
  });
});
