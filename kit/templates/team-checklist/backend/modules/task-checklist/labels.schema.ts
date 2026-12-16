import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { COLORS } from '../../core/pure/utils/colors';
import { hasUpdate, requiredText, UPDATE_EMPTY } from '../../core/pure/common';

export const createLabelSchema = z.object({
  name: requiredText(30, 'Tên nhãn không được để trống.', 'Tên nhãn tối đa 30 ký tự.'),
  color: z.enum(COLORS, { error: 'Màu nhãn không hợp lệ.' }),
}, { error: INVALID_DATA });

export const updateLabelSchema = createLabelSchema.partial().refine(hasUpdate, UPDATE_EMPTY);

export type CreateLabelInput = z.output<typeof createLabelSchema>;
export type UpdateLabelInput = z.output<typeof updateLabelSchema>;

