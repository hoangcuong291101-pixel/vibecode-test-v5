import { z } from 'zod';
import { COLORS } from '../../core/pure/utils/colors';
import { lengthOf } from '../../core/pure/utils/text';

export const CONTACT_TYPES = ['person', 'company'] as const;
export const ContactTypeSchema = z.enum(CONTACT_TYPES, {
  error: 'Loại khách hàng không hợp lệ.',
});

export const NOTE_TYPES = ['call', 'meeting', 'other'] as const;
export const NoteTypeSchema = z.enum(NOTE_TYPES, {
  error: 'Loại ghi chú không hợp lệ.',
});

export const MAX_LABELS_PER_WORKSPACE = 30;

const optionalTrimmed = (max: number, label: string) =>
  z
    .string({ error: `${label} không hợp lệ.` })
    .trim()
    .refine((v) => lengthOf(v) <= max, `${label} tối đa ${max} ký tự.`)
    .optional();

const contactNameSchema = z
  .string({ error: 'Tên khách hàng không được để trống.' })
  .trim()
  .refine((v) => lengthOf(v) >= 1, 'Tên khách hàng không được để trống.')
  .refine((v) => lengthOf(v) <= 120, 'Tên khách hàng tối đa 120 ký tự.');

const optionalEmailSchema = z
  .string({ error: 'Email không hợp lệ.' })
  .trim()
  .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Email chưa đúng định dạng.')
  .refine((v) => lengthOf(v) <= 120, 'Email tối đa 120 ký tự.')
  .optional();

const positiveIntId = (label: string) =>
  z.number({ error: `${label} không hợp lệ.` }).int(`${label} không hợp lệ.`).positive(`${label} không hợp lệ.`);

export const CreateContactSchema = z.object({
  type: ContactTypeSchema.default('person'),
  name: contactNameSchema,
  company: optionalTrimmed(120, 'Tên công ty').default(''),
  phone: optionalTrimmed(30, 'Số điện thoại').default(''),
  email: optionalEmailSchema.default(''),
  ownerId: positiveIntId('Người phụ trách').optional(),
  labelIds: z.array(positiveIntId('Nhãn')).max(MAX_LABELS_PER_WORKSPACE, 'Quá số lượng nhãn cho phép.').optional().default([]),
});

export const UpdateContactSchema = z
  .object({
    type: ContactTypeSchema.optional(),
    name: contactNameSchema.optional(),
    company: optionalTrimmed(120, 'Tên công ty'),
    phone: optionalTrimmed(30, 'Số điện thoại'),
    email: optionalEmailSchema,
    ownerId: positiveIntId('Người phụ trách').optional(),
    labelIds: z.array(positiveIntId('Nhãn')).max(MAX_LABELS_PER_WORKSPACE, 'Quá số lượng nhãn cho phép.').optional(),
  })
  .refine((v) => Object.values(v).some((val) => val !== undefined), 'Không có thông tin cần cập nhật.');

const labelNameSchema = z
  .string({ error: 'Tên nhãn không được để trống.' })
  .trim()
  .refine((v) => lengthOf(v) >= 1, 'Tên nhãn không được để trống.')
  .refine((v) => lengthOf(v) <= 40, 'Tên nhãn tối đa 40 ký tự.');

const labelColorSchema = z.enum(COLORS, { error: 'Màu nhãn không hợp lệ.' });

export const CreateLabelSchema = z.object({
  name: labelNameSchema,
  color: labelColorSchema.default('teal'),
});

export const UpdateLabelSchema = z
  .object({
    name: labelNameSchema.optional(),
    color: labelColorSchema.optional(),
  })
  .refine((v) => v.name !== undefined || v.color !== undefined, 'Không có thông tin cần cập nhật.');

const noteContentSchema = z
  .string({ error: 'Nội dung ghi chú không được để trống.' })
  .trim()
  .refine((v) => lengthOf(v) >= 1, 'Nội dung ghi chú không được để trống.')
  .refine((v) => lengthOf(v) <= 2000, 'Nội dung ghi chú tối đa 2000 ký tự.');

const optionalIsoDatetime = z
  .string({ error: 'Thời điểm ghi chú không hợp lệ.' })
  .refine((v) => !Number.isNaN(Date.parse(v)), 'Thời điểm ghi chú không hợp lệ.')
  .optional();

export const CreateNoteSchema = z.object({
  type: NoteTypeSchema.default('call'),
  content: noteContentSchema,
  notedAt: optionalIsoDatetime,
});

export const UpdateNoteSchema = z
  .object({
    type: NoteTypeSchema.optional(),
    content: noteContentSchema.optional(),
    notedAt: optionalIsoDatetime,
  })
  .refine((v) => v.type !== undefined || v.content !== undefined || v.notedAt !== undefined, 'Không có thông tin cần cập nhật.');

export type ContactType = z.infer<typeof ContactTypeSchema>;
export type NoteType = z.infer<typeof NoteTypeSchema>;
export type CreateContactInput = z.infer<typeof CreateContactSchema>;
export type UpdateContactInput = z.infer<typeof UpdateContactSchema>;
export type CreateLabelInput = z.infer<typeof CreateLabelSchema>;
export type UpdateLabelInput = z.infer<typeof UpdateLabelSchema>;
export type CreateNoteInput = z.infer<typeof CreateNoteSchema>;
export type UpdateNoteInput = z.infer<typeof UpdateNoteSchema>;
