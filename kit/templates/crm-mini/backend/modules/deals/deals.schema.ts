import { z } from 'zod';
import { lengthOf } from '../../core/pure/utils/text';

export const STAGE_KINDS = ['open', 'won', 'lost'] as const;
export const StageKindSchema = z.enum(STAGE_KINDS, { error: 'Loại giai đoạn không hợp lệ.' });
export const MAX_OPEN_STAGES = 10;

const positiveIntId = (label: string) =>
  z.number({ error: `${label} không hợp lệ.` }).int(`${label} không hợp lệ.`).positive(`${label} không hợp lệ.`);

const dealTitleSchema = z
  .string({ error: 'Tên cơ hội không được để trống.' })
  .trim()
  .refine((v) => lengthOf(v) >= 1, 'Tên cơ hội không được để trống.')
  .refine((v) => lengthOf(v) <= 150, 'Tên cơ hội tối đa 150 ký tự.');

const dealValueSchema = z
  .number({ error: 'Giá trị cơ hội không hợp lệ.' })
  .int('Giá trị cơ hội phải là số nguyên.')
  .min(0, 'Giá trị cơ hội phải lớn hơn hoặc bằng 0.');

const optionalDateSchema = z
  .string({ error: 'Ngày dự kiến chốt không hợp lệ.' })
  .trim()
  .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Ngày dự kiến chốt phải có dạng YYYY-MM-DD.')
  .optional();

const optionalNoteSchema = z
  .string({ error: 'Ghi chú không hợp lệ.' })
  .trim()
  .refine((v) => lengthOf(v) <= 2000, 'Ghi chú tối đa 2000 ký tự.')
  .optional();

export const CreateDealSchema = z.object({
  contactId: positiveIntId('Khách hàng'),
  stageId: positiveIntId('Giai đoạn').optional(),
  title: dealTitleSchema,
  value: dealValueSchema.default(0),
  expectedCloseDate: optionalDateSchema.default(''),
  note: optionalNoteSchema.default(''),
  ownerId: positiveIntId('Người phụ trách').optional(),
});

export const UpdateDealSchema = z
  .object({
    contactId: positiveIntId('Khách hàng').optional(),
    title: dealTitleSchema.optional(),
    value: dealValueSchema.optional(),
    expectedCloseDate: optionalDateSchema,
    note: optionalNoteSchema,
    ownerId: positiveIntId('Người phụ trách').optional(),
  })
  .refine((v) => Object.values(v).some((val) => val !== undefined), 'Không có thông tin cần cập nhật.');

export const MoveDealSchema = z.object({
  stageId: positiveIntId('Giai đoạn'),
  position: z.number({ error: 'Vị trí không hợp lệ.' }).int('Vị trí không hợp lệ.').min(0, 'Vị trí không hợp lệ.'),
});

const stageNameSchema = z
  .string({ error: 'Tên giai đoạn không được để trống.' })
  .trim()
  .refine((v) => lengthOf(v) >= 1, 'Tên giai đoạn không được để trống.')
  .refine((v) => lengthOf(v) <= 50, 'Tên giai đoạn tối đa 50 ký tự.');

export const CreateStageSchema = z.object({
  name: stageNameSchema,
});

export const UpdateStageSchema = z.object({
  name: stageNameSchema,
});

export const ReorderStagesSchema = z.object({
  stageIds: z.array(positiveIntId('Giai đoạn')).min(1, 'Danh sách giai đoạn không được trống.'),
});

const commentContentSchema = z
  .string({ error: 'Nội dung bình luận không được để trống.' })
  .trim()
  .refine((v) => lengthOf(v) >= 1, 'Nội dung bình luận không được để trống.')
  .refine((v) => lengthOf(v) <= 2000, 'Nội dung bình luận tối đa 2000 ký tự.');

export const CreateCommentSchema = z.object({
  content: commentContentSchema,
});

export const UpdateCommentSchema = z.object({
  content: commentContentSchema,
});

export type StageKind = z.infer<typeof StageKindSchema>;
export type CreateDealInput = z.infer<typeof CreateDealSchema>;
export type UpdateDealInput = z.infer<typeof UpdateDealSchema>;
export type MoveDealInput = z.infer<typeof MoveDealSchema>;
export type CreateStageInput = z.infer<typeof CreateStageSchema>;
export type UpdateStageInput = z.infer<typeof UpdateStageSchema>;
export type ReorderStagesInput = z.infer<typeof ReorderStagesSchema>;
export type CreateCommentInput = z.infer<typeof CreateCommentSchema>;
export type UpdateCommentInput = z.infer<typeof UpdateCommentSchema>;
