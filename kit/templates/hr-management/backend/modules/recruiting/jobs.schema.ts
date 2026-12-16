import { z } from 'zod';
import { INVALID_DATA } from "../../core/pure/utils/errors";
import { positiveIdSchema, requiredText } from "../../core/pure/common";

export const EMPLOYMENT_TYPES = ['full_time', 'part_time', 'intern', 'seasonal'] as const;
export const JOB_STATUSES = ['draft', 'open', 'paused', 'closed'] as const;
export const CANDIDATE_SOURCES = [
  'careers_page',
  'facebook',
  'topcv',
  'vietnamworks',
  'linkedin',
  'referral',
  'other',
] as const;

export const jobBodySchema = z
  .object(
    {
      title: requiredText(100, 'Vui lòng nhập tên vị trí.', 'Tên vị trí tối đa 100 ký tự.'),
      departmentId: positiveIdSchema('Vui lòng chọn phòng ban.'),
      location: requiredText(80, 'Vui lòng nhập địa điểm làm việc.', 'Địa điểm tối đa 80 ký tự.'),
      employmentType: z.enum(EMPLOYMENT_TYPES, { error: 'Hình thức làm việc không hợp lệ.' }),
      headcount: z
        .number({ error: 'Số lượng cần tuyển không hợp lệ.' })
        .int('Số lượng cần tuyển phải là số nguyên.')
        .min(1, 'Số lượng cần tuyển tối thiểu 1.')
        .max(99, 'Số lượng cần tuyển tối đa 99.'),
      salaryMin: z.number().int().min(0, 'Mức lương không được âm.').nullable().optional(),
      salaryMax: z.number().int().min(0, 'Mức lương không được âm.').nullable().optional(),
      salaryVisible: z.boolean().default(true),
      deadline: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}$/, 'Hạn nộp không hợp lệ.')
        .nullable()
        .optional(),
      ownerId: positiveIdSchema('Vui lòng chọn người phụ trách.'),
      description: requiredText(5000, 'Vui lòng nhập mô tả công việc.', 'Mô tả tối đa 5000 ký tự.'),
      requirements: z.string().trim().max(5000, 'Yêu cầu tối đa 5000 ký tự.').default(''),
      benefits: z.string().trim().max(5000, 'Quyền lợi tối đa 5000 ký tự.').default(''),
      memberIds: z.array(positiveIdSchema()).default([]),
      criteria: z
        .array(requiredText(60, 'Tên tiêu chí không được để trống.', 'Tên tiêu chí tối đa 60 ký tự.'))
        .min(3, 'Cần từ 3 đến 5 tiêu chí đánh giá.')
        .max(5, 'Cần từ 3 đến 5 tiêu chí đánh giá.')
        .optional(),
      status: z.enum(['draft', 'open']).optional(),
    },
    { error: INVALID_DATA },
  )
  .refine(
    (d) => d.salaryMin == null || d.salaryMax == null || d.salaryMax >= d.salaryMin,
    { message: 'Lương đến phải lớn hơn hoặc bằng lương từ.', path: ['salaryMax'] },
  );

export const jobStatusSchema = z.object(
  {
    status: z.enum(JOB_STATUSES, { error: 'Trạng thái tin không hợp lệ.' }),
  },
  { error: INVALID_DATA },
);

export const jobMembersSchema = z.object(
  {
    userIds: z.array(positiveIdSchema()),
  },
  { error: INVALID_DATA },
);

export const publicApplySchema = z.object(
  {
    fullName: requiredText(80, 'Vui lòng nhập họ và tên.', 'Họ và tên tối đa 80 ký tự.'),
    email: z.string().trim().email('Email không hợp lệ.').max(120, 'Email tối đa 120 ký tự.'),
    phone: requiredText(20, 'Vui lòng nhập số điện thoại.', 'Số điện thoại tối đa 20 ký tự.'),
    source: z.enum(CANDIDATE_SOURCES).default('careers_page'),
    coverLetter: z.string().trim().max(2000, 'Thư giới thiệu tối đa 2000 ký tự.').default(''),
    consent: z.literal(true, { error: 'Bạn cần đồng ý để chúng tôi xử lý hồ sơ.' }),
    website: z.string().optional(),
  },
  { error: INVALID_DATA },
);

export type JobBodyInput = z.output<typeof jobBodySchema>;
export type JobStatusInput = z.output<typeof jobStatusSchema>;
export type JobMembersInput = z.output<typeof jobMembersSchema>;
export type PublicApplyInput = z.output<typeof publicApplySchema>;
