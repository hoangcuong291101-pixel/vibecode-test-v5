import { z } from 'zod';
import { COLORS } from '../../core/pure/utils/colors';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { hasUpdate, positiveIdSchema, requiredText, UPDATE_EMPTY } from '../../core/pure/common';

export const NO_DEFAULT_STATUS = 'Nhóm cần có trạng thái mặc định.';
export const INVALID_STATUS = 'Trạng thái không hợp lệ.';
export const statusIdSchema = positiveIdSchema(INVALID_STATUS);
const name = requiredText(40, 'Nhập tên trạng thái.', 'Tên trạng thái tối đa 40 ký tự.');
const color = z.enum(COLORS, { error: 'Màu trạng thái không hợp lệ.' });
export const createStatusSchema = z.object({ name, color }, { error: INVALID_DATA });
export const updateStatusSchema = z.object({
  name: name.optional(),
  color: color.optional(),
  isDefault: z.literal(true, { error: INVALID_DATA }).optional(),
}, { error: INVALID_DATA }).refine(hasUpdate, UPDATE_EMPTY);

export type CreateStatusInput = z.output<typeof createStatusSchema>;
export type UpdateStatusInput = z.output<typeof updateStatusSchema>;

