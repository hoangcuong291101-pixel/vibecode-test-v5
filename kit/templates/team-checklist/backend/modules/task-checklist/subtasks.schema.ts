import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { requiredText, UPDATE_EMPTY } from '../../core/pure/common';

export const MAX_SUBTASKS = 50;
export const TOO_MANY_SUBTASKS = 'Mỗi việc có tối đa 50 việc con.';

const title = requiredText(200, 'Tên việc con không được để trống.', 'Tên việc con tối đa 200 ký tự.');
const done = z.boolean({ error: INVALID_DATA });

export const addSubtaskSchema = z.object({ title }, { error: INVALID_DATA });
export const addSubtaskCountSchema = z.number().max(MAX_SUBTASKS - 1, TOO_MANY_SUBTASKS);

export function addSubtaskSchemaForCount(count: number) {
  return addSubtaskSchema.refine(() => addSubtaskCountSchema.safeParse(count).success, {
    path: ['title'],
    error: TOO_MANY_SUBTASKS,
  });
}
export const updateSubtaskSchema = z
  .object({ title: title.optional(), done: done.optional() }, { error: INVALID_DATA })
  .refine((input) => input.title !== undefined || input.done !== undefined, UPDATE_EMPTY);

export const newSubtasksSchema = z
  .array(z.unknown(), { error: INVALID_DATA })
  .max(MAX_SUBTASKS, TOO_MANY_SUBTASKS)
  .pipe(z.array(z.object({ title, done: done.default(false) }, { error: INVALID_DATA })));

export type AddSubtaskInput = z.output<typeof addSubtaskSchema>;
export type UpdateSubtaskInput = z.output<typeof updateSubtaskSchema>;

