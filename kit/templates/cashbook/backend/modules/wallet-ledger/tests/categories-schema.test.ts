import { describe, expect, it } from 'vitest';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  CATEGORY_KINDS,
  createCategorySchema,
  updateCategorySchema,
} from '../categories.schema';
import { INVALID, firstError, times } from '../../../core/tests/support/first-error';

describe('categories schemas', () => {
  const valid = { kind: 'expense', name: 'Ăn uống', color: 'c1', icon: 'utensils' };

  describe('createCategorySchema', () => {
    it('accepts valid category and trims name', () => {
      expect(createCategorySchema.parse({ ...valid, name: '  Ăn uống  ' }).name).toBe('Ăn uống');
      for (const kind of CATEGORY_KINDS) {
        expect(firstError(createCategorySchema, { ...valid, kind })).toBeNull();
      }
      for (const color of CATEGORY_COLORS) {
        expect(firstError(createCategorySchema, { ...valid, color })).toBeNull();
      }
      for (const icon of CATEGORY_ICONS) {
        expect(firstError(createCategorySchema, { ...valid, icon })).toBeNull();
      }
      expect(firstError(createCategorySchema, { ...valid, name: times('ă', 40) })).toBeNull();
    });

    it('rejects invalid name, kind, color, icon, non-object', () => {
      expect(firstError(createCategorySchema, 'bad')).toBe(INVALID);
      expect(firstError(createCategorySchema, { ...valid, name: '' })).toBe('Tên hạng mục không được để trống.');
      expect(firstError(createCategorySchema, { ...valid, name: '   ' })).toBe('Tên hạng mục không được để trống.');
      expect(firstError(createCategorySchema, { ...valid, name: times('a', 41) })).toBe('Tên hạng mục tối đa 40 ký tự.');
      expect(firstError(createCategorySchema, { ...valid, kind: 'transfer' })).toBe('Loại hạng mục không hợp lệ.');
      expect(firstError(createCategorySchema, { ...valid, color: 'c99' })).toBe('Màu không hợp lệ.');
      expect(firstError(createCategorySchema, { ...valid, icon: 'unknown-icon' })).toBe('Biểu tượng không hợp lệ.');
    });
  });

  describe('updateCategorySchema', () => {
    it('accepts partial updates and empty object', () => {
      expect(firstError(updateCategorySchema, {})).toBeNull();
      expect(firstError(updateCategorySchema, { name: 'Mới', color: 'c5', icon: 'coffee', archived: true })).toBeNull();
    });

    it('rejects invalid fields', () => {
      expect(firstError(updateCategorySchema, { name: '' })).toBe('Tên hạng mục không được để trống.');
      expect(firstError(updateCategorySchema, { color: 'bad' })).toBe('Màu không hợp lệ.');
      expect(firstError(updateCategorySchema, { icon: 'bad' })).toBe('Biểu tượng không hợp lệ.');
      expect(firstError(updateCategorySchema, { archived: 1 })).toBe(INVALID);
    });
  });
});
