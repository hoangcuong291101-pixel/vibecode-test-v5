import { describe, expect, it } from 'vitest';
import { createStatusSchema, statusIdSchema, updateStatusSchema } from '../statuses.schema';
import { firstError } from '../../../core/tests/support/first-error';

describe('workspace statuses', () => {
  it.each(['A', '🌱'.repeat(40)])('accepts the boundaries for a status name', name => {
    expect(createStatusSchema.parse({ name: ` ${name} `, color: 'teal' })).toEqual({ name, color: 'teal' });
  });
  it('provides a message for blank and long names and invalid colors', () => {
    expect(firstError(createStatusSchema, { name: ' ', color: 'gray' })).toBe('Nhập tên trạng thái.');
    expect(firstError(createStatusSchema, { name: '🌱'.repeat(41), color: 'gray' })).toBe('Tên trạng thái tối đa 40 ký tự.');
    expect(firstError(createStatusSchema, { name: 'Chờ', color: 'black' })).toBe('Màu trạng thái không hợp lệ.');
  });
  it.each([0, -1, 1.5, '1', null, Number.MAX_SAFE_INTEGER + 1])('rejects bad status identifiers', id => {
    expect(firstError(statusIdSchema, id)).toBe('Trạng thái không hợp lệ.');
  });
  it('only accepts true for setting the default', () => {
    expect(updateStatusSchema.parse({ isDefault: true })).toEqual({ isDefault: true });
    expect(updateStatusSchema.safeParse({ isDefault: false }).success).toBe(false);
  });
});
