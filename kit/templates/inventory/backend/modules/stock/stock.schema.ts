import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { positiveIdSchema } from '../../core/pure/common';

export const stockDocLineSchema = z.object(
  {
    productId: positiveIdSchema('Sản phẩm không tồn tại hoặc đã ngừng bán.'),
    qty: z
      .number({ error: 'Số lượng phải là số nguyên lớn hơn 0.' })
      .refine((v) => Number.isSafeInteger(v) && v >= 1 && v <= 1_000_000, 'Số lượng phải là số nguyên lớn hơn 0.'),
    unitCost: z
      .number({ error: 'Giá nhập không hợp lệ.' })
      .refine((v) => Number.isSafeInteger(v) && v >= 0 && v <= 1_000_000_000, 'Giá nhập không hợp lệ.')
      .nullable()
      .optional(),
  },
  { error: INVALID_DATA },
);

export const createStockDocSchema = z
  .object(
    {
      type: z.enum(['in', 'out'], { error: INVALID_DATA }),
      reason: z.enum(['purchase', 'adjust_up', 'damaged', 'internal', 'adjust_down'], { error: INVALID_DATA }),
      supplierId: positiveIdSchema('Nhà cung cấp không tồn tại.').nullable().optional(),
      note: z
        .string({ error: INVALID_DATA })
        .trim()
        .refine((v) => lengthOf(v) <= 500, 'Ghi chú tối đa 500 ký tự.')
        .optional()
        .default(''),
      lines: z
        .array(stockDocLineSchema, { error: INVALID_DATA })
        .min(1, 'Phiếu phải có ít nhất một sản phẩm.')
        .max(100, 'Một phiếu tối đa 100 dòng.'),
    },
    { error: INVALID_DATA },
  )
  .superRefine((val, ctx) => {
    const validIn = val.type === 'in' && (val.reason === 'purchase' || val.reason === 'adjust_up');
    const validOut =
      val.type === 'out' &&
      (val.reason === 'damaged' || val.reason === 'internal' || val.reason === 'adjust_down');
    if (!validIn && !validOut) {
      ctx.addIssue({ code: 'custom', path: ['reason'], message: INVALID_DATA });
    }
    if (val.reason !== 'purchase' && val.supplierId !== undefined && val.supplierId !== null) {
      ctx.addIssue({ code: 'custom', path: ['supplierId'], message: INVALID_DATA });
    }
    const seen = new Set<number>();
    for (const line of val.lines) {
      if (seen.has(line.productId)) {
        ctx.addIssue({
          code: 'custom',
          path: ['lines'],
          message: 'Mỗi sản phẩm chỉ xuất hiện một lần trong phiếu.',
        });
        break;
      }
      seen.add(line.productId);
    }
  });

export const cancelStockDocSchema = z.object(
  {
    reason: z
      .string({ error: INVALID_DATA })
      .trim()
      .refine((v) => lengthOf(v) <= 200, 'Lý do tối đa 200 ký tự.')
      .optional()
      .default(''),
  },
  { error: INVALID_DATA },
);

export const createStockCountSchema = z
  .object(
    {
      note: z
        .string({ error: INVALID_DATA })
        .trim()
        .refine((v) => lengthOf(v) <= 200, 'Ghi chú tối đa 200 ký tự.')
        .optional()
        .default(''),
      scope: z.enum(['category', 'all', 'none'], { error: INVALID_DATA }),
      categoryId: positiveIdSchema('Danh mục không tồn tại.').nullable().optional(),
    },
    { error: INVALID_DATA },
  )
  .superRefine((val, ctx) => {
    if (val.scope === 'category' && !val.categoryId) {
      ctx.addIssue({ code: 'custom', path: ['categoryId'], message: 'Danh mục không tồn tại.' });
    }
  });

export const updateStockCountSchema = z.object(
  {
    note: z
      .string({ error: INVALID_DATA })
      .trim()
      .refine((v) => lengthOf(v) <= 200, 'Ghi chú tối đa 200 ký tự.'),
  },
  { error: INVALID_DATA },
);

export const addStockCountLinesSchema = z.object(
  {
    productIds: z.array(positiveIdSchema(), { error: INVALID_DATA }).max(500, 'Một phiếu kiểm tối đa 500 sản phẩm.').optional(),
    categoryId: positiveIdSchema('Danh mục không tồn tại.').optional(),
    all: z.boolean().optional(),
  },
  { error: INVALID_DATA },
);

export const saveStockCountLinesSchema = z.object(
  {
    items: z
      .array(
        z.object({
          productId: positiveIdSchema(),
          countedQty: z
            .number({ error: 'Số đếm phải là số nguyên từ 0 trở lên.' })
            .refine(
              (v) => Number.isSafeInteger(v) && v >= 0 && v <= 1_000_000,
              'Số đếm phải là số nguyên từ 0 trở lên.',
            )
            .nullable(),
        }),
        { error: INVALID_DATA },
      )
      .min(1, INVALID_DATA)
      .max(500, 'Một phiếu kiểm tối đa 500 sản phẩm.'),
  },
  { error: INVALID_DATA },
);

export type CreateStockDocInput = z.infer<typeof createStockDocSchema>;
export type CreateStockCountInput = z.infer<typeof createStockCountSchema>;
export type AddStockCountLinesInput = z.infer<typeof addStockCountLinesSchema>;
export type SaveStockCountLinesInput = z.infer<typeof saveStockCountLinesSchema>;
