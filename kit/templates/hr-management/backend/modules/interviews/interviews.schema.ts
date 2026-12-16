import { z } from 'zod';
import { INVALID_DATA } from "../../core/pure/utils/errors";
import { positiveIdSchema, requiredText } from "../../core/pure/common";

export const INTERVIEW_FORMATS = ['in_person', 'video', 'phone'] as const;
export const RECOMMENDATIONS = ['pass', 'hold', 'fail'] as const;

export const createInterviewSchema = z.object(
  {
    applicationId: positiveIdSchema('Vui lòng chọn hồ sơ ứng tuyển.'),
    title: requiredText(80, 'Vui lòng nhập tên vòng phỏng vấn.', 'Tên vòng tối đa 80 ký tự.'),
    date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn ngày phỏng vấn.'),
    startTime: z.string().regex(/^\d{2}:\d{2}$/, 'Vui lòng nhập giờ bắt đầu hợp lệ.'),
    durationMinutes: z.number().int().refine((v) => [30, 45, 60, 90].includes(v), 'Thời lượng không hợp lệ.').default(60),
    format: z.enum(INTERVIEW_FORMATS, { error: 'Hình thức phỏng vấn không hợp lệ.' }),
    locationOrLink: z.string().trim().max(250, 'Địa điểm / liên kết tối đa 250 ký tự.').nullable().optional(),
    interviewerIds: z
      .array(positiveIdSchema())
      .min(1, 'Vui lòng chọn ít nhất 1 người phỏng vấn.')
      .max(3, 'Chọn tối đa 3 người phỏng vấn.'),
    notes: z.string().trim().max(1000, 'Ghi chú tối đa 1000 ký tự.').nullable().optional(),
  },
  { error: INVALID_DATA },
);

export const updateInterviewSchema = createInterviewSchema.omit({ applicationId: true });

export const submitScorecardSchema = z.object(
  {
    recommendation: z.enum(RECOMMENDATIONS, { error: 'Vui lòng chọn kết luận đánh giá.' }),
    overallComment: z.string().trim().max(2000, 'Nhận xét chung tối đa 2000 ký tự.').nullable().optional(),
    ratings: z
      .array(
        z.object({
          criterionId: positiveIdSchema(),
          score: z.number().int().min(1, 'Điểm từ 1 đến 5.').max(5, 'Điểm từ 1 đến 5.'),
          comment: z.string().trim().max(500, 'Nhận xét tối đa 500 ký tự.').nullable().optional(),
        }),
      )
      .min(1, 'Vui lòng chấm điểm các tiêu chí.'),
  },
  { error: INVALID_DATA },
);

export const createTaskSchema = z.object(
  {
    title: requiredText(120, 'Vui lòng nhập tên việc.', 'Tên việc tối đa 120 ký tự.'),
    candidateId: positiveIdSchema().nullable().optional(),
    assigneeId: positiveIdSchema('Vui lòng chọn người phụ trách.'),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Hạn chót không hợp lệ.').nullable().optional(),
  },
  { error: INVALID_DATA },
);

export const updateTaskSchema = z.object(
  {
    done: z.boolean().optional(),
    title: requiredText(120, 'Vui lòng nhập tên việc.', 'Tên việc tối đa 120 ký tự.').optional(),
    dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Hạn chót không hợp lệ.').nullable().optional(),
  },
  { error: INVALID_DATA },
);

export type CreateInterviewInput = z.output<typeof createInterviewSchema>;
export type UpdateInterviewInput = z.output<typeof updateInterviewSchema>;
export type SubmitScorecardInput = z.output<typeof submitScorecardSchema>;
export type CreateTaskInput = z.output<typeof createTaskSchema>;
export type UpdateTaskInput = z.output<typeof updateTaskSchema>;
