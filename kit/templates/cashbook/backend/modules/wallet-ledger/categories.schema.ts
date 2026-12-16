import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';

export const CATEGORY_KINDS = ['income', 'expense'] as const;
export const CATEGORY_COLORS = ['c1', 'c2', 'c3', 'c4', 'c5', 'c6', 'c7', 'c8', 'c9', 'c10'] as const;
export const CATEGORY_ICONS = [
  'utensils', 'coffee', 'car', 'bus', 'house', 'zap', 'droplet', 'wifi',
  'smartphone', 'shopping-bag', 'shirt', 'heart-pulse', 'graduation-cap', 'gamepad-2',
  'film', 'plane', 'gift', 'baby', 'dog', 'package', 'store', 'wallet', 'piggy-bank', 'circle-ellipsis',
] as const;

export type CategoryKind = (typeof CATEGORY_KINDS)[number];
export type CategoryColor = (typeof CATEGORY_COLORS)[number];
export type CategoryIcon = (typeof CATEGORY_ICONS)[number];

const categoryName = z
  .string({ error: 'Tên hạng mục không được để trống.' })
  .trim()
  .min(1, 'Tên hạng mục không được để trống.')
  .refine((v) => lengthOf(v) <= 40, 'Tên hạng mục tối đa 40 ký tự.');

export const createCategorySchema = z.object(
  {
    kind: z.enum(CATEGORY_KINDS, { error: 'Loại hạng mục không hợp lệ.' }),
    name: categoryName,
    color: z.enum(CATEGORY_COLORS, { error: 'Màu không hợp lệ.' }),
    icon: z.enum(CATEGORY_ICONS, { error: 'Biểu tượng không hợp lệ.' }),
  },
  { error: INVALID_DATA },
);

export const updateCategorySchema = z.object(
  {
    name: categoryName.optional(),
    color: z.enum(CATEGORY_COLORS, { error: 'Màu không hợp lệ.' }).optional(),
    icon: z.enum(CATEGORY_ICONS, { error: 'Biểu tượng không hợp lệ.' }).optional(),
    archived: z.boolean({ error: INVALID_DATA }).optional(),
  },
  { error: INVALID_DATA },
);

export type CreateCategoryInput = z.output<typeof createCategorySchema>;
export type UpdateCategoryInput = z.output<typeof updateCategorySchema>;
