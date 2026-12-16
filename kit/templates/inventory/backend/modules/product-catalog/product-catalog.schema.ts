import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { hasUpdate, positiveIdSchema, requiredText, UPDATE_EMPTY } from '../../core/pure/common';

export const categorySchema = z.object(
  {
    name: requiredText(60, 'Hãy nhập tên danh mục.', 'Tên danh mục tối đa 60 ký tự.'),
  },
  { error: INVALID_DATA },
);

export const phoneFieldSchema = z
  .string({ error: INVALID_DATA })
  .trim()
  .refine((v) => v.length <= 20 && /^[0-9 .+\-]*$/.test(v), 'Số điện thoại không hợp lệ.');

export const supplierSchema = z.object(
  {
    name: requiredText(100, 'Hãy nhập tên nhà cung cấp.', 'Tên nhà cung cấp tối đa 100 ký tự.'),
    phone: phoneFieldSchema.optional().default(''),
    address: z
      .string({ error: INVALID_DATA })
      .trim()
      .refine((v) => lengthOf(v) <= 200, 'Địa chỉ tối đa 200 ký tự.')
      .optional()
      .default(''),
    note: z
      .string({ error: INVALID_DATA })
      .trim()
      .refine((v) => lengthOf(v) <= 500, 'Ghi chú tối đa 500 ký tự.')
      .optional()
      .default(''),
  },
  { error: INVALID_DATA },
);

export const updateSupplierSchema = supplierSchema.partial().refine(hasUpdate, UPDATE_EMPTY);

const vndIntSchema = (msg: string) =>
  z.number({ error: msg }).refine((v) => Number.isSafeInteger(v) && v >= 0 && v <= 1_000_000_000, msg);

export const createProductSchema = z.object(
  {
    name: requiredText(120, 'Hãy nhập tên sản phẩm.', 'Tên sản phẩm tối đa 120 ký tự.'),
    sku: z
      .string({ error: INVALID_DATA })
      .trim()
      .refine((v) => lengthOf(v) <= 40, 'Mã SKU tối đa 40 ký tự.')
      .optional()
      .default(''),
    unit: requiredText(30, 'Hãy nhập đơn vị tính.', 'Đơn vị tính tối đa 30 ký tự.'),
    categoryId: positiveIdSchema().nullable().optional().default(null),
    salePrice: vndIntSchema('Giá bán không hợp lệ.'),
    costPrice: vndIntSchema('Giá nhập không hợp lệ.').optional().default(0),
    lowStockThreshold: z
      .number({ error: 'Ngưỡng sắp hết không hợp lệ.' })
      .refine((v) => Number.isSafeInteger(v) && v >= 0 && v <= 100_000, 'Ngưỡng sắp hết không hợp lệ.')
      .optional()
      .default(5),
    note: z
      .string({ error: INVALID_DATA })
      .trim()
      .refine((v) => lengthOf(v) <= 500, 'Ghi chú tối đa 500 ký tự.')
      .optional()
      .default(''),
  },
  { error: INVALID_DATA },
);

export const updateProductSchema = z
  .object(
    {
      name: requiredText(120, 'Hãy nhập tên sản phẩm.', 'Tên sản phẩm tối đa 120 ký tự.').optional(),
      sku: z
        .string({ error: INVALID_DATA })
        .trim()
        .refine((v) => lengthOf(v) >= 1 && lengthOf(v) <= 40, 'Mã SKU từ 1 đến 40 ký tự.')
        .optional(),
      unit: requiredText(30, 'Hãy nhập đơn vị tính.', 'Đơn vị tính tối đa 30 ký tự.').optional(),
      categoryId: positiveIdSchema().nullable().optional(),
      salePrice: vndIntSchema('Giá bán không hợp lệ.').optional(),
      costPrice: vndIntSchema('Giá nhập không hợp lệ.').optional(),
      lowStockThreshold: z
        .number({ error: 'Ngưỡng sắp hết không hợp lệ.' })
        .refine((v) => Number.isSafeInteger(v) && v >= 0 && v <= 100_000, 'Ngưỡng sắp hết không hợp lệ.')
        .optional(),
      active: z.boolean({ error: INVALID_DATA }).optional(),
      note: z
        .string({ error: INVALID_DATA })
        .trim()
        .refine((v) => lengthOf(v) <= 500, 'Ghi chú tối đa 500 ký tự.')
        .optional(),
    },
    { error: INVALID_DATA },
  )
  .refine(hasUpdate, UPDATE_EMPTY);

export type CategoryInput = z.infer<typeof categorySchema>;
export type SupplierInput = z.infer<typeof supplierSchema>;
export type CreateProductInput = z.infer<typeof createProductSchema>;
export type UpdateProductInput = z.infer<typeof updateProductSchema>;
