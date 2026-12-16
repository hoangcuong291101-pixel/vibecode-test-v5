import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import {
  advanceRejectSchema,
  advanceRequestSchema,
  advanceSettingsSchema,
  clockSchema,
  dayHoursSchema,
  editItemSchema,
  employeeSchema,
  fixedSchema,
  holidaySchema,
  lateSchema,
  leaveRequestSchema,
  leaveReviewSchema,
  leaveSettingsSchema,
  manualItemSchema,
  moneyField,
  newPassword,
  newUsername,
  notifySchema,
  overtimeSchema,
  periodSettingsSchema,
  reportSchema,
  resolveReportSchema,
  rosterChangeSchema,
  ruleSchema,
  standingSchema,
  templateSchema,
  timeEntrySchema,
  typeDefaultSchema,
  typesSchema,
} from '../../../contract';

// First error per field, like the forms show them.
function errors(schema: z.ZodType, value: unknown): Record<string, string> {
  const result = schema.safeParse(value);
  if (result.success) return {};
  const out: Record<string, string> = {};
  for (const issue of result.error.issues) out[issue.path.join('.') || 'form'] ??= issue.message;
  return out;
}
const first = (schema: z.ZodType, value: unknown) => Object.values(errors(schema, value))[0];

describe('account (features/auth.md, O1)', () => {
  it.each([['', 'Vui lòng nhập tên đăng nhập.'], ['   ', 'Vui lòng nhập tên đăng nhập.'], ['ab', 'Tên đăng nhập cần ít nhất 3 ký tự.'], [' ab ', 'Tên đăng nhập cần ít nhất 3 ký tự.'],
    ['a'.repeat(31), 'Tên đăng nhập tối đa 30 ký tự.'], ...['qa ten', 'qa\tten', 'qa.tên', 'qa-ten', 'qa@ten', 'qa🧪ten', 'ｑａｔｅｎ', '<b>qa</b>'].map(v => [v, 'Tên đăng nhập chỉ gồm chữ thường không dấu, số, dấu chấm và dấu gạch dưới.'])])(
    'username %j → %s', (value, message) => expect(first(newUsername, value)).toBe(message));
  it.each(['123', 'abc', 'a'.repeat(30), '...', '___', '.qaten'])('accepts username %s', value => expect(newUsername.safeParse(value).success).toBe(true));
  it('normalises the username', () => expect(newUsername.parse(' Abc.D_1 ')).toBe('abc.d_1'));
  it.each([['', 'Vui lòng nhập mật khẩu.'], ['abc12', 'Mật khẩu cần ít nhất 6 ký tự.'], ['a'.repeat(129), 'Mật khẩu tối đa 128 ký tự.'],
    ...['      ', ' abc123', 'abc123 ', 'abc 123', 'abc\t123', 'abc\n123', ' ' + 'a'.repeat(127)].map(v => [v, 'Mật khẩu không được có khoảng trắng.']),
    ...['ábc123', 'matkhẩu1', 'Đ12345', 'abc123🧪', 'пароль1', '１２３４５６', 'abc123€', 'a'.repeat(127) + 'á'].map(v => [v, 'Mật khẩu chỉ gồm chữ không dấu, số và ký hiệu trên bàn phím.'])])(
    'password %j → %s', (value, message) => expect(first(newPassword, value)).toBe(message));
  it.each(['abc123', 'abcdef', 'a'.repeat(128), 'Abc!@#$%^&*()', '\'"<>/\\|~123', '123456'])('accepts password %s', value => expect(newPassword.safeParse(value).success).toBe(true));
});

describe('money (features/money-vnd.md)', () => {
  const amount = moneyField('Số tiền');
  it.each([[1, true], [999999999999, true]])('accepts %d', value => expect(amount.parse(value)).toBe(value));
  it.each([[0, 'Số tiền phải lớn hơn 0.'], [-1, 'Số tiền phải lớn hơn 0.'], [1000000000000, 'Số tiền tối đa 999.999.999.999 đ.'], ['50000', 'Số tiền không hợp lệ.'],
    ['50.000', 'Số tiền không hợp lệ.'], [1500.5, 'Số tiền không hợp lệ.'], [null, 'Số tiền không hợp lệ.'], [Number.NaN, 'Số tiền không hợp lệ.'], [undefined, 'Vui lòng nhập số tiền.']])(
    '%j → %s', (value, message) => expect(first(amount, value)).toBe(message));
  it('allows zero when asked', () => {
    expect(moneyField('Số tiền', { allowZero: true }).parse(0)).toBe(0);
    expect(first(moneyField('Số tiền', { allowZero: true }), -1)).toBe('Số tiền không hợp lệ.');
  });
});

describe('employee sheet (O1, O2, O4)', () => {
  const base = { fullName: 'Lan', position: '', birthDate: '', phone: '', startDate: '2026-12-01', status: 'active', scheduleType: 'shift', canEditOwnShifts: false,
    payKind: 'hourly', payRate: 28000, rateDate: '2026-12-09', patternDate: '2026-12-09', pattern: [1, null, null, null, null, null, 3], username: '', password: '' };
  const create = employeeSchema({ today: '2026-12-09', hasAccount: false });
  const edit = employeeSchema({ today: '2026-12-09', hasAccount: true });
  it('creates a profile without an account when both boxes are empty', () => expect(create.parse(base)).toMatchObject({ username: '', password: '' }));
  it('normalises the username and keeps the password as typed', () => expect(create.parse({ ...base, username: ' Lan_01 ', password: 'abc123' })).toMatchObject({ username: 'lan_01', password: 'abc123' }));
  it('asks for the missing box when only one is filled', () => {
    expect(errors(create, { ...base, username: 'lan' })).toEqual({ password: 'Vui lòng nhập mật khẩu.' });
    expect(errors(create, { ...base, password: 'abc123' })).toEqual({ username: 'Vui lòng nhập tên đăng nhập.' });
  });
  it('keeps the current password when editing with an empty box, but needs the username', () => {
    expect(edit.safeParse({ ...base, username: 'lan' }).success).toBe(true);
    expect(errors(edit, base)).toEqual({ username: 'Vui lòng nhập tên đăng nhập.' });
    expect(errors(edit, { ...base, username: 'lan', password: 'abc' })).toEqual({ password: 'Mật khẩu cần ít nhất 6 ký tự.' });
  });
  it('shows one error per field, in order', () => {
    expect(errors(create, { ...base, fullName: '  ', birthDate: '2026-12-10', phone: '12ab', startDate: '', payRate: 0, username: 'ab', password: 'a b' })).toEqual({
      fullName: 'Vui lòng nhập họ tên.', birthDate: 'Ngày sinh không thể ở tương lai.', phone: 'Số điện thoại không hợp lệ.', startDate: 'Vui lòng chọn ngày vào làm.',
      payRate: 'Mức lương phải lớn hơn 0.', username: 'Tên đăng nhập cần ít nhất 3 ký tự.', password: 'Mật khẩu không được có khoảng trắng.' });
  });
  it.each([['0901 234 567', true], ['090123456', true], ['090123456789', false], ['09012345', false]])('phone %s → %s', (phone, ok) =>
    expect(create.safeParse({ ...base, phone }).success).toBe(ok));
  it('limits the name to 100 characters and needs a pay rate', () => {
    expect(first(create, { ...base, fullName: 'a'.repeat(101) })).toBe('Họ tên tối đa 100 ký tự.');
    expect(first(create, { ...base, payRate: undefined })).toBe('Vui lòng nhập mức lương.');
  });
});

describe('settings (SPEC "Cài đặt")', () => {
  it('needs at least one schedule type', () => {
    expect(first(typesSchema, { types: [] })).toBe('Chọn ít nhất một loại lịch.');
    expect(typesSchema.safeParse({ types: ['fixed'] }).success).toBe(true);
    expect(first(typeDefaultSchema, { kind: 'monthly', amount: 0 })).toBe('Mức lương phải lớn hơn 0.');
  });
  it('checks office hours and the lunch break', () => {
    const ok = { days: [0, 1, 2, 3, 4], start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00' };
    expect(fixedSchema.safeParse(ok).success).toBe(true);
    expect(fixedSchema.safeParse({ ...ok, breakStart: '', breakEnd: '' }).success).toBe(true);
    expect(errors(fixedSchema, { ...ok, days: [] })).toEqual({ days: 'Chọn ít nhất một ngày làm.' });
    expect(errors(fixedSchema, { ...ok, end: '08:00' })).toMatchObject({ end: 'Giờ ra phải sau giờ vào.' });
    expect(errors(fixedSchema, { ...ok, breakEnd: '' })).toEqual({ breakEnd: 'Giờ nghỉ trưa kết thúc phải sau giờ bắt đầu.' });
    expect(errors(fixedSchema, { ...ok, breakStart: '07:00', breakEnd: '08:30' })).toEqual({ breakEnd: 'Giờ nghỉ trưa phải nằm trong giờ làm.' });
  });
  it.each([
    [lateSchema, { grace: 0, penalty: false, amount: undefined }, {}], [lateSchema, { grace: 120, penalty: true, amount: 1 }, {}],
    [lateSchema, { grace: 121, penalty: true, amount: 0 }, { grace: 'Nhập số phút từ 0 đến 120.', amount: 'Số tiền phải lớn hơn 0.' }],
    [lateSchema, { grace: 1.5, penalty: false, amount: 0 }, { grace: 'Nhập số phút từ 0 đến 120.' }],
    [overtimeSchema, { enabled: true, minMinutes: 600, mode: 'multiplier', weekday: 1, holiday: 10, amount: 0 }, {}],
    [overtimeSchema, { enabled: true, minMinutes: 601, mode: 'multiplier', weekday: 0.9, holiday: 10.5, amount: 0 }, { minMinutes: 'Nhập số phút từ 0 đến 600.', holiday: 'Nhập hệ số từ 1 đến 10.', weekday: 'Nhập hệ số từ 1 đến 10.' }],
    [overtimeSchema, { enabled: false, minMinutes: -1, mode: 'amount', weekday: 0, holiday: 3, amount: undefined }, { minMinutes: 'Nhập số phút từ 0 đến 600.', amount: 'Vui lòng nhập số tiền.' }],
    [leaveSettingsSchema, { paidDays: 60 }, {}], [leaveSettingsSchema, { paidDays: 61 }, { paidDays: 'Nhập số ngày từ 0 đến 60.' }],
    [advanceSettingsSchema, { enabled: true, percent: 0, perPeriod: 11 }, { percent: 'Nhập từ 1 đến 100.', perPeriod: 'Nhập từ 1 đến 10.' }],
    [advanceSettingsSchema, { enabled: false, percent: 100, perPeriod: 1 }, {}],
    [periodSettingsSchema, { startDay: 28, attendanceAfter: 15, payrollAfter: 1 }, {}],
    [periodSettingsSchema, { startDay: 29, attendanceAfter: 0, payrollAfter: 16 }, { startDay: 'Nhập ngày từ 1 đến 28.', attendanceAfter: 'Nhập từ 1 đến 15 ngày.', payrollAfter: 'Nhập từ 1 đến 15 ngày.' }],
    [notifySchema, { clock: true, late: false, leave: true, advance: true, report: true, period: true }, {}],
    [notifySchema, { clock: 'yes', late: false, leave: true, advance: true, report: true, period: true }, { clock: 'Dữ liệu gửi lên không hợp lệ.' }],
  ] as [z.ZodType, unknown, Record<string, string>][])('%#: bounds of number settings', (schema, value, expected) => expect(errors(schema, value)).toEqual(expected));
  it('checks holidays, templates, rules and weekly patterns', () => {
    expect(errors(holidaySchema, { name: ' ', start: '2027-02-05', end: '2027-02-20', paid: true })).toEqual({ name: 'Vui lòng nhập tên ngày lễ.', end: 'Chọn ngày kết thúc từ ngày bắt đầu, tối đa 15 ngày.' });
    expect(holidaySchema.safeParse({ name: 'Tết', start: '2027-02-05', end: '2027-02-19', paid: true }).success).toBe(true);
    expect(errors(templateSchema, { name: 'Ca sáng', start: '07:00', end: '07:00', tint: 'amber', date: '2026-12-09' })).toEqual({ end: 'Giờ kết thúc phải khác giờ bắt đầu.' });
    expect(templateSchema.safeParse({ name: 'Ca đêm', start: '22:00', end: '06:00', tint: 'rose', date: '2026-12-09' }).success).toBe(true);
    const rule = { name: 'Bảo hiểm', direction: 'subtract', unit: 'percent', value: 10.5, description: '', scope: 'fixed', date: '2026-12-09' };
    expect(ruleSchema.parse(rule)).toMatchObject({ value: 10.5 });
    expect(errors(ruleSchema, { ...rule, value: 101 })).toEqual({ value: 'Nhập phần trăm lớn hơn 0 và tối đa 100.' });
    expect(errors(ruleSchema, { ...rule, value: 0 })).toEqual({ value: 'Nhập phần trăm lớn hơn 0 và tối đa 100.' });
    expect(errors(ruleSchema, { ...rule, unit: 'money', value: 1.5 })).toEqual({ value: 'Nhập số tiền dương hợp lệ.' });
    expect(ruleSchema.parse({ ...rule, unit: 'perDay', value: 30000, scope: 3 })).toMatchObject({ scope: 3 });
    expect(errors(standingSchema, { date: '', shifts: [1, null, null, null, null, null, null] })).toEqual({ date: 'Chọn ngày áp dụng từ hôm nay trong kỳ đang mở.' });
    expect(errors(standingSchema, { date: '2026-12-09', shifts: [1] })).toEqual({ shifts: 'Dữ liệu gửi lên không hợp lệ.' });
  });
});

describe('schedule, attendance, requests and records', () => {
  it('checks the day card forms', () => {
    expect(errors(dayHoursSchema, { start: '09:00', end: '09:00' })).toEqual({ end: 'Giờ kết thúc phải sau giờ bắt đầu.' });
    expect(errors(rosterChangeSchema, { templateId: 1 })).toEqual({ employeeId: 'Chọn một nhân viên để thêm.' });
    expect(clockSchema.parse({})).toEqual({});
  });
  it('checks typed times', () => {
    expect(errors(timeEntrySchema, { inTime: '', outAt: '', reason: '' })).toEqual({ inTime: 'Vui lòng nhập giờ vào.' });
    expect(errors(timeEntrySchema, { inTime: '08:00', outAt: '2026-12-09 17:00', reason: '' })).toEqual({ outAt: 'Giờ ra phải sau giờ vào, trong vòng 24 giờ và không ở tương lai.' });
    expect(timeEntrySchema.parse({ inTime: '08:00', outAt: '2026-12-09T17:00', reason: ' Quên bấm ' })).toEqual({ inTime: '08:00', outAt: '2026-12-09T17:00', reason: 'Quên bấm' });
  });
  it('checks leave requests and decisions (O6)', () => {
    const schema = leaveRequestSchema('2026-12-09');
    expect(errors(schema, { start: '2026-12-08', end: '2026-12-08', reason: '' })).toEqual({ start: 'Chọn ngày bắt đầu từ hôm nay.', reason: 'Vui lòng nhập lý do nghỉ.' });
    expect(errors(schema, { start: '2026-12-10', end: '2027-01-09', reason: 'x' })).toEqual({ end: 'Chọn ngày kết thúc từ ngày bắt đầu và tối đa 30 ngày.' });
    expect(schema.safeParse({ start: '2026-12-10', end: '2027-01-08', reason: 'x' }).success).toBe(true);
    expect(errors(schema, { start: '2026-12-10', end: '2026-12-09', reason: 'a'.repeat(501) })).toEqual({ end: 'Chọn ngày kết thúc từ ngày bắt đầu và tối đa 30 ngày.', reason: 'Lý do tối đa 500 ký tự.' });
    expect(errors(leaveReviewSchema, { decision: 'rejected', note: ' ' })).toEqual({ note: 'Vui lòng nhập lý do từ chối.' });
    expect(errors(leaveReviewSchema, { note: '' })).toEqual({ decision: 'Chọn một quyết định.' });
    expect(errors(leaveReviewSchema, { decision: 'paid', note: 'a'.repeat(201) })).toEqual({ note: 'Ghi chú tối đa 200 ký tự.' });
  });
  it('checks advances, reports and payslip items (O5, O8)', () => {
    expect(errors(advanceRequestSchema, { amount: undefined, reason: '' })).toEqual({ amount: 'Vui lòng nhập số tiền.', reason: 'Vui lòng nhập lý do.' });
    expect(errors(advanceRejectSchema, { note: '' })).toEqual({ note: 'Vui lòng nhập lý do từ chối.' });
    expect(errors(reportSchema, { kind: 'payroll', message: 'a'.repeat(501) })).toEqual({ message: 'Tối đa 500 ký tự.' });
    expect(errors(reportSchema, { kind: 'payroll', message: '' })).toEqual({ message: 'Vui lòng mô tả chỗ sai.' });
    expect(errors(resolveReportSchema, { reply: 'a'.repeat(201) })).toEqual({ reply: 'Tối đa 200 ký tự.' });
    expect(errors(manualItemSchema, { name: '', direction: 'add', value: 0, reason: '' })).toEqual({ name: 'Vui lòng nhập tên khoản.', value: 'Số tiền phải lớn hơn 0.', reason: 'Vui lòng nhập lý do.' });
    expect(editItemSchema.safeParse({ direction: 'subtract', value: 20000, reason: 'Bỏ phạt một lần' }).success).toBe(true);
  });
});
