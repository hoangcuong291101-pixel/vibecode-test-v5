import { z } from 'zod';
import { INVALID_DATA } from '../../core/pure/utils/errors';
import { isValidDay } from '../../core/pure/utils/dates';
import { lengthOf } from '../../core/pure/utils/text';
import { hasUpdate, positiveIdSchema, requiredText, UPDATE_EMPTY } from '../../core/pure/common';
import { statusIdSchema } from './statuses.schema';
import { newSubtasksSchema } from './subtasks.schema';

const title = requiredText(200, 'Tiêu đề không được để trống.', 'Tiêu đề tối đa 200 ký tự.');
export const INVALID_TASK_LABEL = 'Nhãn không hợp lệ.';
export const INVALID_TASK_ASSIGNEE = 'Người được giao không còn ở trong nhóm.';
const dueDateInvalid = 'Hạn chót không hợp lệ.';
const labelIds = z.array(positiveIdSchema(INVALID_TASK_LABEL), { error: INVALID_TASK_LABEL })
  .max(10, 'Mỗi việc gắn tối đa 10 nhãn.')
  .refine((ids) => new Set(ids).size === ids.length, INVALID_TASK_LABEL);
const fields = {
  description: z.string({ error: INVALID_DATA }).trim()
    .refine((value) => lengthOf(value) <= 5000, 'Mô tả tối đa 5000 ký tự.').optional(),
  dueDate: z.string({ error: dueDateInvalid }).refine(isValidDay, dueDateInvalid).nullable().optional(),
  assigneeId: positiveIdSchema(INVALID_TASK_ASSIGNEE).nullable().optional(),
  labelIds: labelIds.optional(),
};

// Additional fields, including status, are ignored on create: a new task uses the team's default status.
export const createTaskSchema = z.object({ title, ...fields, subtasks: newSubtasksSchema.optional() }, { error: INVALID_DATA });

// Clients can include additional fields on update. Only the fields in this schema are written.
export const updateTaskSchema = z
  .object({
    title: title.optional(),
    description: fields.description,
    statusId: statusIdSchema.optional(),
    dueDate: fields.dueDate,
    assigneeId: fields.assigneeId,
    labelIds: fields.labelIds,
  }, { error: INVALID_DATA })
  .refine(hasUpdate, UPDATE_EMPTY);

export type CreateTaskInput = z.output<typeof createTaskSchema>;
export type UpdateTaskInput = z.output<typeof updateTaskSchema>;

