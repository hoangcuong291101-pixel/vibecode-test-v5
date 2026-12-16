import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { lengthOf } from '../../core/pure/utils/text';
import { hasUpdate, requiredText, UPDATE_EMPTY } from '../../core/pure/common';

const title = requiredText(120, 'Tiêu đề không được để trống.', 'Tiêu đề tối đa 120 ký tự.');
const body = z.string({ error: INVALID_DATA }).refine((value) => lengthOf(value) <= 5000, 'Nội dung tối đa 5000 ký tự.');

export const createNoteSchema = z.object({ title, body: body.default('') }, { error: INVALID_DATA });
export const updateNoteSchema = z.object({ title: title.optional(), body: body.optional() }, { error: INVALID_DATA }).refine(hasUpdate, UPDATE_EMPTY);

export type CreateNoteInput = z.output<typeof createNoteSchema>;
export type UpdateNoteInput = z.output<typeof updateNoteSchema>;

