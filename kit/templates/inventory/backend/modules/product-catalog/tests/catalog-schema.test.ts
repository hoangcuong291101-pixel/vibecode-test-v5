import { describe, expect, it } from 'vitest';
import {
  categorySchema,
  createProductSchema,
  phoneFieldSchema,
  supplierSchema,
  updateProductSchema,
  updateSupplierSchema,
} from '../product-catalog.schema';
import { UPDATE_EMPTY } from '../../../core/pure/common';
import { INVALID_DATA } from '../../../core/pure/utils/errors';
import { firstError } from '../../../core/tests/support/first-error';

describe('catalog & product schemas', () => {
  it('R3: validates categorySchema boundaries', () => {
    expect(categorySchema.parse({ name: '  Đồ uống  ' })).toEqual({ name: 'Đồ uống' });
    expect(categorySchema.safeParse({ name: 'a'.repeat(60) }).success).toBe(true);
    expect(firstError(categorySchema, { name: '   ' })).toBe('Hãy nhập tên danh mục.');
    expect(firstError(categorySchema, { name: 'a'.repeat(61) })).toBe('Tên danh mục tối đa 60 ký tự.');
  });

  it('R3: validates phoneFieldSchema, supplierSchema, and updateSupplierSchema', () => {
    expect(phoneFieldSchema.safeParse('0901 234-567').success).toBe(true);
    expect(phoneFieldSchema.safeParse('+84 901.234.567').success).toBe(true);
    expect(firstError(phoneFieldSchema, '0901abc')).toBe('Số điện thoại không hợp lệ.');
    expect(firstError(phoneFieldSchema, '0'.repeat(21))).toBe('Số điện thoại không hợp lệ.');

    expect(supplierSchema.parse({ name: '  NCC A  ' })).toEqual({
      name: 'NCC A',
      phone: '',
      address: '',
      note: '',
    });
    expect(firstError(supplierSchema, { name: '' })).toBe('Hãy nhập tên nhà cung cấp.');
    expect(firstError(supplierSchema, { name: 'a'.repeat(101) })).toBe('Tên nhà cung cấp tối đa 100 ký tự.');
    expect(firstError(supplierSchema, { name: 'NCC', address: 'a'.repeat(201) })).toBe('Địa chỉ tối đa 200 ký tự.');
    expect(firstError(supplierSchema, { name: 'NCC', note: 'a'.repeat(501) })).toBe('Ghi chú tối đa 500 ký tự.');

    expect(firstError(updateSupplierSchema, { name: '' })).toBe('Hãy nhập tên nhà cung cấp.');
    expect(updateSupplierSchema.safeParse({ phone: '0909000111' }).success).toBe(true);
  });

  it('R3: validates createProductSchema & updateProductSchema fields', () => {
    expect(
      createProductSchema.safeParse({
        name: 'Cà phê hạt 500g',
        unit: 'gói',
        salePrice: 150000,
      }).success,
    ).toBe(true);
    expect(firstError(createProductSchema, { name: '', unit: 'gói', salePrice: 1000 })).toBe(
      'Hãy nhập tên sản phẩm.',
    );
    expect(firstError(createProductSchema, { name: 'Cà phê', unit: 'gói', salePrice: -1 })).toBe(
      'Giá bán không hợp lệ.',
    );
    expect(firstError(createProductSchema, { name: 'Cà phê', unit: 'gói', salePrice: 1000, costPrice: 1_000_000_001 })).toBe(
      'Giá nhập không hợp lệ.',
    );
    expect(firstError(createProductSchema, { name: 'Cà phê', unit: 'gói', salePrice: 1000, lowStockThreshold: 100_001 })).toBe(
      'Ngưỡng sắp hết không hợp lệ.',
    );

    expect(firstError(updateProductSchema, {})).toBe(UPDATE_EMPTY);
    expect(updateProductSchema.safeParse({ active: false }).success).toBe(true);
    expect(updateProductSchema.safeParse({ sku: 'SKU-01', categoryId: null }).success).toBe(true);
    expect(firstError(updateProductSchema, { sku: '' })).toBe('Mã SKU từ 1 đến 40 ký tự.');
    expect(firstError(updateProductSchema, { sku: 'x'.repeat(41) })).toBe('Mã SKU từ 1 đến 40 ký tự.');
    expect(firstError(updateProductSchema, { active: 'yes' })).toBe(INVALID_DATA);
  });
});
