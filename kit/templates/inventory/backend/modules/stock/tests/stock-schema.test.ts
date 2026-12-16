import { describe, expect, it } from 'vitest';
import {
  addStockCountLinesSchema,
  cancelStockDocSchema,
  createStockCountSchema,
  createStockDocSchema,
  saveStockCountLinesSchema,
  updateStockCountSchema,
} from '../stock.schema';
import { INVALID_DATA } from '../../../core/pure/utils/errors';
import { firstError } from '../../../core/tests/support/first-error';

describe('stock & stock-count schemas', () => {
  it('R4: validates stock doc lines boundaries (1..100, no duplicates, int qty)', () => {
    expect(
      createStockDocSchema.safeParse({
        type: 'in',
        reason: 'purchase',
        lines: [{ productId: 1, qty: 10, unitCost: 50000 }],
      }).success,
    ).toBe(true);

    expect(firstError(createStockDocSchema, { type: 'in', reason: 'purchase', lines: [] })).toBe(
      'Phiếu phải có ít nhất một sản phẩm.',
    );

    const lines101 = Array.from({ length: 101 }, (_, i) => ({ productId: i + 1, qty: 1 }));
    expect(firstError(createStockDocSchema, { type: 'in', reason: 'purchase', lines: lines101 })).toBe(
      'Một phiếu tối đa 100 dòng.',
    );

    expect(
      firstError(createStockDocSchema, {
        type: 'in',
        reason: 'purchase',
        lines: [
          { productId: 1, qty: 1 },
          { productId: 1, qty: 2 },
        ],
      }),
    ).toBe('Mỗi sản phẩm chỉ xuất hiện một lần trong phiếu.');

    expect(
      firstError(createStockDocSchema, {
        type: 'in',
        reason: 'purchase',
        lines: [{ productId: 1, qty: 1.5 }],
      }),
    ).toBe('Số lượng phải là số nguyên lớn hơn 0.');
  });

  it('R4: validates stock doc type/reason pairing and supplierId rule', () => {
    expect(
      createStockDocSchema.safeParse({
        type: 'in',
        reason: 'purchase',
        supplierId: 2,
        lines: [{ productId: 1, qty: 5 }],
      }).success,
    ).toBe(true);

    expect(
      createStockDocSchema.safeParse({
        type: 'out',
        reason: 'damaged',
        lines: [{ productId: 1, qty: 1 }],
      }).success,
    ).toBe(true);

    // Mismatched type & reason
    expect(
      firstError(createStockDocSchema, {
        type: 'in',
        reason: 'damaged',
        lines: [{ productId: 1, qty: 1 }],
      }),
    ).toBe(INVALID_DATA);

    expect(
      firstError(createStockDocSchema, {
        type: 'out',
        reason: 'purchase',
        lines: [{ productId: 1, qty: 1 }],
      }),
    ).toBe(INVALID_DATA);

    // supplierId only allowed when reason === 'purchase'
    expect(
      firstError(createStockDocSchema, {
        type: 'in',
        reason: 'adjust_up',
        supplierId: 1,
        lines: [{ productId: 1, qty: 1 }],
      }),
    ).toBe(INVALID_DATA);
  });

  it('R4: validates cancelStockDocSchema, createStockCountSchema, updateStockCountSchema, addStockCountLinesSchema', () => {
    expect(cancelStockDocSchema.parse({})).toEqual({ reason: '' });
    expect(cancelStockDocSchema.parse({ reason: '  Nhập nhầm  ' })).toEqual({ reason: 'Nhập nhầm' });
    expect(firstError(cancelStockDocSchema, { reason: 'x'.repeat(201) })).toBe('Lý do tối đa 200 ký tự.');

    expect(createStockCountSchema.safeParse({ scope: 'all' }).success).toBe(true);
    expect(createStockCountSchema.safeParse({ scope: 'none' }).success).toBe(true);
    expect(createStockCountSchema.safeParse({ scope: 'category', categoryId: 3 }).success).toBe(true);
    expect(firstError(createStockCountSchema, { scope: 'category' })).toBe('Danh mục không tồn tại.');
    expect(firstError(createStockCountSchema, { scope: 'all', note: 'x'.repeat(201) })).toBe('Ghi chú tối đa 200 ký tự.');

    expect(updateStockCountSchema.parse({ note: '  Kiểm cuối tháng  ' })).toEqual({ note: 'Kiểm cuối tháng' });
    expect(firstError(updateStockCountSchema, { note: 'x'.repeat(201) })).toBe('Ghi chú tối đa 200 ký tự.');

    expect(addStockCountLinesSchema.safeParse({ productIds: [1, 2] }).success).toBe(true);
    expect(addStockCountLinesSchema.safeParse({ categoryId: 1 }).success).toBe(true);
    expect(addStockCountLinesSchema.safeParse({ all: true }).success).toBe(true);
    expect(
      firstError(addStockCountLinesSchema, {
        productIds: Array.from({ length: 501 }, (_, i) => i + 1),
      }),
    ).toBe('Một phiếu kiểm tối đa 500 sản phẩm.');
  });

  it('R2: validates stock count countedQty boundaries', () => {
    expect(
      saveStockCountLinesSchema.safeParse({
        items: [
          { productId: 1, countedQty: 0 },
          { productId: 2, countedQty: null },
        ],
      }).success,
    ).toBe(true);

    expect(
      firstError(saveStockCountLinesSchema, {
        items: [{ productId: 1, countedQty: -1 }],
      }),
    ).toBe('Số đếm phải là số nguyên từ 0 trở lên.');

    expect(
      firstError(saveStockCountLinesSchema, {
        items: [{ productId: 1, countedQty: 1.5 }],
      }),
    ).toBe('Số đếm phải là số nguyên từ 0 trở lên.');
  });
});
