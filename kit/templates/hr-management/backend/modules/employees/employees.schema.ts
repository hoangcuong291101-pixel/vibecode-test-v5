import { z } from 'zod';
import { INVALID_DATA } from "../../core/pure/utils/errors";
import { positiveIdSchema, requiredText } from "../../core/pure/common";

export const CONTRACT_TYPES = ['probation', 'fixed_term', 'indefinite', 'part_time', 'intern'] as const;
export const EMPLOYEE_STATUSES = ['active', 'probation', 'left'] as const;
export const GENDERS = ['male', 'female', 'other'] as const;

export const employeeBodySchema = z
  .object(
    {
      fullName: requiredText(80, 'Vui lòng nhập họ và tên.', 'Họ và tên tối đa 80 ký tự.'),
      email: z.string().trim().email('Email không hợp lệ.').max(120, 'Email tối đa 120 ký tự.').nullable().optional(),
      phone: z.string().trim().max(20, 'Số điện thoại tối đa 20 ký tự.').nullable().optional(),
      dateOfBirth: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày sinh không hợp lệ.').nullable().optional(),
      gender: z.enum(GENDERS).nullable().optional(),
      address: z.string().trim().max(200, 'Địa chỉ tối đa 200 ký tự.').nullable().optional(),
      idNumber: z.string().trim().max(20, 'Số CCCD tối đa 20 ký tự.').nullable().optional(),
      departmentId: positiveIdSchema('Vui lòng chọn phòng ban.'),
      title: requiredText(80, 'Vui lòng nhập chức danh.', 'Chức danh tối đa 80 ký tự.'),
      workLocation: z.string().trim().max(80, 'Nơi làm việc tối đa 80 ký tự.').nullable().optional(),
      startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn ngày vào làm.'),
      contractType: z.enum(CONTRACT_TYPES, { error: 'Loại hợp đồng không hợp lệ.' }),
      contractEndDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày hết hạn hợp đồng không hợp lệ.').nullable().optional(),
      status: z.enum(EMPLOYEE_STATUSES, { error: 'Trạng thái không hợp lệ.' }).default('active'),
      leftDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày nghỉ việc không hợp lệ.').nullable().optional(),
      baseSalary: z.number().int().min(0, 'Lương cơ bản không được âm.').nullable().optional(),
    },
    { error: INVALID_DATA },
  )
  .refine((d) => d.status !== 'left' || Boolean(d.leftDate), {
    message: 'Vui lòng nhập ngày nghỉ việc.',
    path: ['leftDate'],
  });

export const convertToEmployeeSchema = z.object(
  {
    departmentId: positiveIdSchema('Vui lòng chọn phòng ban.'),
    title: requiredText(80, 'Vui lòng nhập chức danh.', 'Chức danh tối đa 80 ký tự.'),
    workLocation: z.string().trim().max(80).nullable().optional(),
    startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Vui lòng chọn ngày vào làm.'),
    contractType: z.enum(CONTRACT_TYPES).default('probation'),
    status: z.enum(EMPLOYEE_STATUSES).default('probation'),
    copyCv: z.boolean().default(true),
  },
  { error: INVALID_DATA },
);

export type EmployeeBodyInput = z.output<typeof employeeBodySchema>;
export type ConvertToEmployeeInput = z.output<typeof convertToEmployeeSchema>;
