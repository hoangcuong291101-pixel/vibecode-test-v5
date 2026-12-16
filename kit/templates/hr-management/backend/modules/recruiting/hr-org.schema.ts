import { z } from 'zod';
import { COLORS } from "../../core/pure/utils/colors";
import { INVALID_DATA } from "../../core/pure/utils/errors";
import { hasUpdate, requiredText, UPDATE_EMPTY } from "../../core/pure/common";

export const updateSettingsSchema = z
  .object(
    {
      contactEmail: z
        .string()
        .trim()
        .email('Email liên hệ không hợp lệ.')
        .max(120, 'Email tối đa 120 ký tự.')
        .nullable()
        .optional(),
      careersSlug: z
        .string()
        .trim()
        .toLowerCase()
        .regex(/^[a-z0-9-]{3,40}$/, 'Mã trang tuyển dụng gồm 3–40 ký tự chữ thường, số hoặc dấu gạch ngang.')
        .optional(),
      careersEnabled: z.boolean().optional(),
      careersIntro: z.string().trim().max(1000, 'Giới thiệu tối đa 1000 ký tự.').optional(),
    },
    { error: INVALID_DATA },
  )
  .refine(hasUpdate, UPDATE_EMPTY);

export const departmentSchema = z.object(
  {
    name: requiredText(40, 'Tên phòng ban không được để trống.', 'Tên phòng ban tối đa 40 ký tự.'),
    color: z.enum(COLORS, { error: 'Màu phòng ban không hợp lệ.' }).default('blue'),
  },
  { error: INVALID_DATA },
);

export const emailTemplateSchema = z.object(
  {
    name: requiredText(60, 'Tên mẫu email không được để trống.', 'Tên mẫu email tối đa 60 ký tự.'),
    subject: requiredText(150, 'Tiêu đề email không được để trống.', 'Tiêu đề email tối đa 150 ký tự.'),
    body: requiredText(5000, 'Nội dung email không được để trống.', 'Nội dung email tối đa 5000 ký tự.'),
  },
  { error: INVALID_DATA },
);

export const defaultCriteriaSchema = z.object(
  {
    items: z
      .array(requiredText(60, 'Tên tiêu chí không được để trống.', 'Tên tiêu chí tối đa 60 ký tự.'))
      .min(3, 'Cần từ 3 đến 5 tiêu chí đánh giá.')
      .max(5, 'Cần từ 3 đến 5 tiêu chí đánh giá.'),
  },
  { error: INVALID_DATA },
);

export type UpdateSettingsInput = z.output<typeof updateSettingsSchema>;
export type DepartmentInput = z.output<typeof departmentSchema>;
export type EmailTemplateInput = z.output<typeof emailTemplateSchema>;
export type DefaultCriteriaInput = z.output<typeof defaultCriteriaSchema>;
