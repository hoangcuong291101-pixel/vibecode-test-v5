import { z } from 'zod';
import { lengthOf } from '../../core/pure/utils/text';

export const FOLLOW_UP_TABS = ['today', 'overdue', 'upcoming', 'done'] as const;
export const FollowUpTabSchema = z.enum(FOLLOW_UP_TABS, { error: 'Tab nhắc việc không hợp lệ.' });

const positiveIntId = (label: string) =>
  z.number({ error: `${label} không hợp lệ.` }).int(`${label} không hợp lệ.`).positive(`${label} không hợp lệ.`);

const titleSchema = z
  .string({ error: 'Tiêu đề nhắc việc không được để trống.' })
  .trim()
  .refine((v) => lengthOf(v) >= 1, 'Tiêu đề nhắc việc không được để trống.')
  .refine((v) => lengthOf(v) <= 150, 'Tiêu đề nhắc việc tối đa 150 ký tự.');

const dueDateSchema = z
  .string({ error: 'Ngày hạn không hợp lệ.' })
  .trim()
  .refine((v) => /^\d{4}-\d{2}-\d{2}$/.test(v), 'Ngày hạn phải có dạng YYYY-MM-DD.');

const dueTimeSchema = z
  .string({ error: 'Giờ hạn không hợp lệ.' })
  .trim()
  .refine((v) => v === '' || /^([01]\d|2[0-3]):[0-5]\d$/.test(v), 'Giờ hạn phải có dạng HH:MM.')
  .optional();

export const CreateFollowUpSchema = z.object({
  contactId: positiveIntId('Khách hàng'),
  title: titleSchema,
  dueDate: dueDateSchema,
  dueTime: dueTimeSchema.default(''),
  ownerId: positiveIntId('Người được giao').optional(),
});

export const UpdateFollowUpSchema = z
  .object({
    contactId: positiveIntId('Khách hàng').optional(),
    title: titleSchema.optional(),
    dueDate: dueDateSchema.optional(),
    dueTime: dueTimeSchema,
    ownerId: positiveIntId('Người được giao').optional(),
    done: z.boolean({ error: 'Trạng thái hoàn thành không hợp lệ.' }).optional(),
  })
  .refine((v) => Object.values(v).some((val) => val !== undefined), 'Không có thông tin cần cập nhật.');

export type FollowUpTab = z.infer<typeof FollowUpTabSchema>;
export type CreateFollowUpInput = z.infer<typeof CreateFollowUpSchema>;
export type UpdateFollowUpInput = z.infer<typeof UpdateFollowUpSchema>;
