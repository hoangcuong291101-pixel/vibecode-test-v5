import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { positiveIdSchema } from '../../core/pure/common';

export const orderLineSchema = z.object(
  {
    productId: positiveIdSchema('Sản phẩm không tồn tại hoặc đã ngừng bán.'),
    qty: z
      .number({ error: 'Số lượng phải là số nguyên lớn hơn 0.' })
      .refine((v) => Number.isSafeInteger(v) && v >= 1 && v <= 100_000, 'Số lượng phải là số nguyên lớn hơn 0.'),
  },
  { error: INVALID_DATA },
);

export const createOrderSchema = z
  .object(
    {
      lines: z
        .array(orderLineSchema, { error: INVALID_DATA })
        .min(1, 'Đơn hàng phải có ít nhất một sản phẩm.')
        .max(100, 'Một đơn tối đa 100 dòng.'),
      discount: z
        .number({ error: 'Giảm giá không được lớn hơn tổng tiền hàng.' })
        .refine(
          (v) => Number.isSafeInteger(v) && v >= 0 && v <= 1_000_000_000,
          'Giảm giá không được lớn hơn tổng tiền hàng.',
        )
        .optional()
        .default(0),
      paymentMethod: z.enum(['cash', 'transfer'], { error: INVALID_DATA }),
      customerId: positiveIdSchema('Khách hàng không tồn tại.').nullable().optional().default(null),
      note: z
        .string({ error: INVALID_DATA })
        .trim()
        .refine((v) => lengthOf(v) <= 500, 'Ghi chú tối đa 500 ký tự.')
        .optional()
        .default(''),
    },
    { error: INVALID_DATA },
  )
  .superRefine((val, ctx) => {
    const seen = new Set<number>();
    for (const l of val.lines) {
      if (seen.has(l.productId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines'],
          message: 'Mỗi sản phẩm chỉ xuất hiện một lần trong đơn.',
        });
        break;
      }
      seen.add(l.productId);
    }
  });

export const cancelOrderSchema = z.object(
  {
    reason: z
      .string({ error: 'Hãy nhập lý do huỷ đơn.' })
      .trim()
      .min(1, 'Hãy nhập lý do huỷ đơn.')
      .refine((v) => lengthOf(v) <= 200, 'Lý do tối đa 200 ký tự.'),
  },
  { error: INVALID_DATA },
);

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
export type CancelOrderInput = z.infer<typeof cancelOrderSchema>;
