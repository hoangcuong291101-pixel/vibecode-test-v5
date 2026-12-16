import { z } from 'zod';
import { INVALID_DATA } from "../../core/pure/utils/errors";
import { positiveIdSchema, requiredText } from "../../core/pure/common";
import { CANDIDATE_SOURCES } from './jobs.schema';

export const createCandidateSchema = z.object(
  {
    fullName: requiredText(80, 'Vui lòng nhập họ và tên.', 'Họ và tên tối đa 80 ký tự.'),
    email: z.string().trim().email('Email không hợp lệ.').max(120, 'Email tối đa 120 ký tự.').nullable().optional(),
    phone: z.string().trim().max(20, 'Số điện thoại tối đa 20 ký tự.').nullable().optional(),
    location: z.string().trim().max(80, 'Địa điểm tối đa 80 ký tự.').nullable().optional(),
    headline: z.string().trim().max(100, 'Vị trí hiện tại tối đa 100 ký tự.').nullable().optional(),
    jobId: positiveIdSchema('Vui lòng chọn tin tuyển dụng.'),
    source: z.enum(CANDIDATE_SOURCES).default('other'),
    sourceNote: z.string().trim().max(200, 'Ghi chú nguồn tối đa 200 ký tự.').nullable().optional(),
    labelIds: z.array(positiveIdSchema()).default([]),
    existingCandidateId: positiveIdSchema().optional(),
  },
  { error: INVALID_DATA },
);

export const updateCandidateSchema = z.object(
  {
    fullName: requiredText(80, 'Vui lòng nhập họ và tên.', 'Họ và tên tối đa 80 ký tự.'),
    email: z.string().trim().email('Email không hợp lệ.').max(120, 'Email tối đa 120 ký tự.').nullable().optional(),
    phone: z.string().trim().max(20, 'Số điện thoại tối đa 20 ký tự.').nullable().optional(),
    location: z.string().trim().max(80, 'Địa điểm tối đa 80 ký tự.').nullable().optional(),
    headline: z.string().trim().max(100, 'Vị trí hiện tại tối đa 100 ký tự.').nullable().optional(),
    source: z.enum(CANDIDATE_SOURCES).default('other'),
    sourceNote: z.string().trim().max(200, 'Ghi chú nguồn tối đa 200 ký tự.').nullable().optional(),
  },
  { error: INVALID_DATA },
);

export const candidateLabelsSchema = z.object(
  {
    labelIds: z.array(positiveIdSchema()),
  },
  { error: INVALID_DATA },
);

export const addApplicationSchema = z.object(
  {
    jobId: positiveIdSchema('Vui lòng chọn tin tuyển dụng.'),
    stageKey: z.string().trim().min(1).default('applied'),
  },
  { error: INVALID_DATA },
);

export const moveApplicationSchema = z.object(
  {
    stage: requiredText(40, 'Vòng tuyển không hợp lệ.', 'Vòng tuyển không hợp lệ.'),
    index: z
      .number({ error: 'Dữ liệu gửi lên không hợp lệ.' })
      .int('Dữ liệu gửi lên không hợp lệ.')
      .min(0, 'Dữ liệu gửi lên không hợp lệ.'),
  },
  { error: INVALID_DATA },
);

export const rejectApplicationSchema = z.object(
  {
    reason: requiredText(200, 'Vui lòng chọn lý do loại.', 'Lý do tối đa 200 ký tự.'),
  },
  { error: INVALID_DATA },
);

export const renameStageSchema = z.object(
  {
    label: requiredText(40, 'Tên vòng không được để trống.', 'Tên vòng tối đa 40 ký tự.'),
  },
  { error: INVALID_DATA },
);

export const createActivitySchema = z.object(
  {
    kind: z.enum(['note', 'call', 'email'], { error: 'Loại hoạt động không hợp lệ.' }).default('note'),
    content: requiredText(2000, 'Nội dung không được để trống.', 'Nội dung tối đa 2000 ký tự.'),
    applicationId: positiveIdSchema().nullable().optional(),
  },
  { error: INVALID_DATA },
);

export type CreateCandidateInput = z.output<typeof createCandidateSchema>;
export type UpdateCandidateInput = z.output<typeof updateCandidateSchema>;
export type CandidateLabelsInput = z.output<typeof candidateLabelsSchema>;
export type AddApplicationInput = z.output<typeof addApplicationSchema>;
export type MoveApplicationInput = z.output<typeof moveApplicationSchema>;
export type RejectApplicationInput = z.output<typeof rejectApplicationSchema>;
export type RenameStageInput = z.output<typeof renameStageSchema>;
export type CreateActivityInput = z.output<typeof createActivitySchema>;
