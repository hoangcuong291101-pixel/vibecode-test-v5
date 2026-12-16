// Settings forms (#/settings, SPEC "Cài đặt"). Number fields arrive as numbers; the form turns "1,5" into 1.5 first.
import { z } from 'zod';
import { TINTS } from '../../core/pure/timesheet/format';
import { NOTICE_KINDS } from '../../core/pure/timesheet/types';
import {
  INVALID_DATA, dateField, idField, intIn, moneyField, numberIn, object, optionalText, optionalTime, payKindField, requiredText, scheduleTypeField, timeField,
} from '../../core/pure/timesheet/fields';

export const SETTINGS_MESSAGES = {
  configDate: 'Chọn ngày từ hôm nay trong kỳ đang mở.',
  standingDate: 'Chọn ngày áp dụng từ hôm nay trong kỳ đang mở.',
  holidayLocked: 'Ngày này thuộc kỳ công đã chốt.',
  holidayOverlap: 'Trùng với một ngày lễ khác.',
  holidayDeleteLocked: 'Ngày lễ thuộc kỳ công đã chốt.',
  typesOpenEntry: 'Bổ sung giờ ra cho nhân viên thuộc loại sắp tắt.',
  notFound: 'Không tìm thấy mục này.',
};

export const typesSchema = object({
  types: z.array(scheduleTypeField, { error: INVALID_DATA }).min(1, 'Chọn ít nhất một loại lịch.'),
});
export const typeDefaultSchema = object({ kind: payKindField, amount: moneyField('Mức lương') });
export const fixedSchema = object({
  days: z.array(intIn(0, 6, INVALID_DATA), { error: INVALID_DATA }).min(1, 'Chọn ít nhất một ngày làm.'),
  start: timeField('Giờ ra phải sau giờ vào.'),
  end: timeField('Giờ ra phải sau giờ vào.'),
  breakStart: optionalTime('Giờ nghỉ trưa kết thúc phải sau giờ bắt đầu.'),
  breakEnd: optionalTime('Giờ nghỉ trưa kết thúc phải sau giờ bắt đầu.'),
}).superRefine((value, ctx) => {
  if (value.end <= value.start) ctx.addIssue({ code: 'custom', path: ['end'], message: 'Giờ ra phải sau giờ vào.' });
  if (value.breakStart || value.breakEnd) {
    if (!value.breakStart || !value.breakEnd || value.breakEnd <= value.breakStart) {
      ctx.addIssue({ code: 'custom', path: ['breakEnd'], message: 'Giờ nghỉ trưa kết thúc phải sau giờ bắt đầu.' });
    } else if (value.breakStart < value.start || value.breakEnd > value.end) {
      ctx.addIssue({ code: 'custom', path: ['breakEnd'], message: 'Giờ nghỉ trưa phải nằm trong giờ làm.' });
    }
  }
});
export const lateSchema = object({
  grace: intIn(0, 120, 'Nhập số phút từ 0 đến 120.'),
  penalty: z.boolean({ error: INVALID_DATA }),
  amount: z.unknown().optional(),
}).superRefine((value, ctx) => {
  if (!value.penalty) return;
  const checked = moneyField('Số tiền').safeParse(value.amount);
  if (!checked.success) ctx.addIssue({ code: 'custom', path: ['amount'], message: checked.error.issues[0].message });
});
export const overtimeSchema = object({
  enabled: z.boolean({ error: INVALID_DATA }),
  minMinutes: intIn(0, 600, 'Nhập số phút từ 0 đến 600.'),
  mode: z.enum(['multiplier', 'amount'], { error: INVALID_DATA }),
  weekday: z.unknown().optional(),
  holiday: numberIn(1, 10, 'Nhập hệ số từ 1 đến 10.'),
  amount: z.unknown().optional(),
}).superRefine((value, ctx) => {
  const checked = value.mode === 'amount' ? moneyField('Số tiền').safeParse(value.amount) : numberIn(1, 10, 'Nhập hệ số từ 1 đến 10.').safeParse(value.weekday);
  if (!checked.success) ctx.addIssue({ code: 'custom', path: [value.mode === 'amount' ? 'amount' : 'weekday'], message: checked.error.issues[0].message });
});
export const leaveSettingsSchema = object({ paidDays: intIn(0, 60, 'Nhập số ngày từ 0 đến 60.') });
export const advanceSettingsSchema = object({
  enabled: z.boolean({ error: INVALID_DATA }),
  percent: intIn(1, 100, 'Nhập từ 1 đến 100.'),
  perPeriod: intIn(1, 10, 'Nhập từ 1 đến 10.'),
});
export const periodSettingsSchema = object({
  startDay: intIn(1, 28, 'Nhập ngày từ 1 đến 28.'),
  attendanceAfter: intIn(1, 15, 'Nhập từ 1 đến 15 ngày.'),
  payrollAfter: intIn(1, 15, 'Nhập từ 1 đến 15 ngày.'),
});
export const notifySchema = object(Object.fromEntries(NOTICE_KINDS.map(kind => [kind, z.boolean({ error: INVALID_DATA })])) as Record<(typeof NOTICE_KINDS)[number], z.ZodBoolean>);

export const holidaySchema = object({
  name: requiredText('Vui lòng nhập tên ngày lễ.', 100, 'Tên ngày lễ tối đa 100 ký tự.'),
  start: dateField('Chọn ngày bắt đầu.'),
  end: dateField('Chọn ngày kết thúc từ ngày bắt đầu, tối đa 15 ngày.'),
  paid: z.boolean({ error: INVALID_DATA }),
}).superRefine((value, ctx) => {
  const days = (Date.parse(value.end) - Date.parse(value.start)) / 864e5;
  if (days < 0 || days > 14) ctx.addIssue({ code: 'custom', path: ['end'], message: 'Chọn ngày kết thúc từ ngày bắt đầu, tối đa 15 ngày.' });
});
export const templateSchema = object({
  name: requiredText('Vui lòng nhập tên ca.', 50, 'Tên ca tối đa 50 ký tự.'),
  start: timeField('Vui lòng nhập giờ bắt đầu.'),
  end: timeField('Giờ kết thúc phải khác giờ bắt đầu.'),
  tint: z.enum(TINTS, { error: INVALID_DATA }),
  date: dateField(SETTINGS_MESSAGES.configDate),
}).superRefine((value, ctx) => {
  if (value.end === value.start) ctx.addIssue({ code: 'custom', path: ['end'], message: 'Giờ kết thúc phải khác giờ bắt đầu.' });
});
export const ruleSchema = object({
  name: requiredText('Vui lòng nhập tên khoản.', 100, 'Tên khoản tối đa 100 ký tự.'),
  direction: z.enum(['add', 'subtract'], { error: INVALID_DATA }),
  unit: z.enum(['money', 'perDay', 'percent'], { error: INVALID_DATA }),
  value: z.unknown().optional(),
  description: optionalText(200, 'Mô tả tối đa 200 ký tự.'),
  scope: z.union([z.enum(['all', 'fixed', 'shift']), idField], { error: INVALID_DATA }),
  date: dateField(SETTINGS_MESSAGES.configDate),
}).transform((value, ctx) => {
  const percent = value.unit === 'percent';
  const message = percent ? 'Nhập phần trăm lớn hơn 0 và tối đa 100.' : 'Nhập số tiền dương hợp lệ.';
  const checked = (percent ? numberIn(0.01, 100, message) : moneyField('Số tiền')).safeParse(value.value);
  if (!checked.success || (percent && (value.value as number) <= 0)) { ctx.addIssue({ code: 'custom', path: ['value'], message }); return z.NEVER; }
  return { ...value, value: checked.data as number };
});
export const standingSchema = object({
  date: dateField(SETTINGS_MESSAGES.standingDate),
  shifts: z.array(idField.nullable(), { error: INVALID_DATA }).length(7, INVALID_DATA),
});
export const ownShiftSchema = object({ canEditOwnShifts: z.boolean({ error: INVALID_DATA }) });
export type RuleInput = z.output<typeof ruleSchema>;
