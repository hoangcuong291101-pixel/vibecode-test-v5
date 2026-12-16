import { describe, expect, it } from 'vitest';
import { cancelOrderSchema, createOrderSchema } from '../orders.schema';
import { firstError } from '../../../core/tests/support/first-error';

describe('orders schemas', () => {
  it('R3: validates order lines, paymentMethod, discount, and cancel reason', () => {
    expect(
      createOrderSchema.safeParse({
        lines: [{ productId: 1, qty: 2 }],
        discount: 0,
        paymentMethod: 'cash',
      }).success,
    ).toBe(true);

    expect(firstError(createOrderSchema, { lines: [], paymentMethod: 'cash' })).toBe(
      'Đơn hàng phải có ít nhất một sản phẩm.',
    );

    expect(
      firstError(createOrderSchema, {
        lines: [
          { productId: 1, qty: 1 },
          { productId: 1, qty: 2 },
        ],
        paymentMethod: 'cash',
      }),
    ).toBe('Mỗi sản phẩm chỉ xuất hiện một lần trong đơn.');

    expect(
      firstError(createOrderSchema, {
        lines: [{ productId: 1, qty: 1.5 }],
        paymentMethod: 'cash',
      }),
    ).toBe('Số lượng phải là số nguyên lớn hơn 0.');

    expect(firstError(cancelOrderSchema, { reason: '   ' })).toBe('Hãy nhập lý do huỷ đơn.');
  });
});
