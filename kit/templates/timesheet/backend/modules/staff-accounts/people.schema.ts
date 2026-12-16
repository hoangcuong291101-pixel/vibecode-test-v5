// Employee sheet (#/people): profile, schedule, pay and sign-in account in one save (SPEC O1, O2, O4).
import { z } from 'zod';
import { newPassword, newUsername } from '../../core/pure/timesheet/account-fields';
import { INVALID_DATA, dateField, idField, moneyField, object, optionalDate, optionalText, payKindField, requiredText, scheduleTypeField } from '../../core/pure/timesheet/fields';

export const PEOPLE_MESSAGES = {
  typeOff: 'Bật loại lịch này trước khi bật hoạt động.',
  openEntry: 'Bổ sung giờ ra trước khi ngừng hoạt động.',
  rateDate: 'Chọn ngày áp dụng từ ngày vào làm.',
  rateLocked: 'Chọn ngày áp dụng sau kỳ công đã chốt gần nhất.',
  patternDate: 'Chọn ngày trong kỳ mở, từ hôm nay và từ ngày vào làm.',
  patternTemplate: 'Ca mẫu chưa áp dụng vào ngày bắt đầu.',
  notFound: 'Không tìm thấy nhân viên này.',
};

// today: the shop date; hasAccount: the profile already has an account (empty password keeps it).
export function employeeSchema({ today, hasAccount }: { today: string; hasAccount: boolean }) {
  return object({
    fullName: requiredText('Vui lòng nhập họ tên.', 100, 'Họ tên tối đa 100 ký tự.'),
    position: optionalText(100, 'Chức vụ tối đa 100 ký tự.'),
    birthDate: optionalDate('Ngày sinh không hợp lệ.').refine(value => value === '' || value <= today, 'Ngày sinh không thể ở tương lai.'),
    phone: z.string({ error: INVALID_DATA }).transform(value => value.replace(/\s/g, ''))
      .refine(value => value === '' || /^\d{9,11}$/.test(value), 'Số điện thoại không hợp lệ.'),
    startDate: dateField('Vui lòng chọn ngày vào làm.'),
    status: z.enum(['active', 'inactive'], { error: INVALID_DATA }),
    scheduleType: scheduleTypeField,
    canEditOwnShifts: z.boolean({ error: INVALID_DATA }),
    payKind: payKindField,
    payRate: moneyField('Mức lương'),
    rateDate: dateField(PEOPLE_MESSAGES.rateDate),
    patternDate: optionalDate(PEOPLE_MESSAGES.patternDate),
    pattern: z.array(idField.nullable(), { error: INVALID_DATA }).length(7, INVALID_DATA),
    username: z.string({ error: INVALID_DATA }),
    password: z.string({ error: INVALID_DATA }),
  }).superRefine((value, ctx) => {
    const username = value.username.trim();
    if (username || value.password || hasAccount) {
      const checked = newUsername.safeParse(value.username);
      if (!checked.success) ctx.addIssue({ code: 'custom', path: ['username'], message: checked.error.issues[0].message });
    }
    if ((username || value.password) && (!hasAccount || value.password)) {
      const checked = newPassword.safeParse(value.password);
      if (!checked.success) ctx.addIssue({ code: 'custom', path: ['password'], message: checked.error.issues[0].message });
    }
  }).transform(value => ({ ...value, username: value.username.trim().toLowerCase() }));
}
export type EmployeeInput = z.output<ReturnType<typeof employeeSchema>>;
