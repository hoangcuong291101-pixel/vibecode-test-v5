// Attendance and payroll periods (#/records, SPEC O5, O8).
import { z } from 'zod';
import { INVALID_DATA, dateField, moneyField, object, optionalText, requiredText } from '../../core/pure/timesheet/fields';

export const RECORD_MESSAGES = {
  attendanceClosed: 'Bảng công kỳ này đã chốt.',
  payrollNotReady: 'Bảng lương kỳ này chưa tính.',
  payrollClosed: 'Bảng lương kỳ này đã chốt.',
  reportClosed: 'Đã hết hạn báo sai cho kỳ này.',
  periodNotFound: 'Không tìm thấy kỳ này.',
  itemNotFound: 'Không tìm thấy khoản này.',
  reportNotFound: 'Không tìm thấy báo sai này.',
  reportDone: 'Báo sai này đã xử lý.',
};
export const reportSchema = object({
  kind: z.enum(['attendance', 'payroll'], { error: INVALID_DATA }),
  message: requiredText('Vui lòng mô tả chỗ sai.', 500, 'Tối đa 500 ký tự.'),
});
export const resolveReportSchema = object({ reply: optionalText(200, 'Tối đa 200 ký tự.') });
// Amount typed as a positive number; direction gives the sign.
const signedAmount = { direction: z.enum(['add', 'subtract'], { error: INVALID_DATA }), value: moneyField('Số tiền') };
export const manualItemSchema = object({
  name: requiredText('Vui lòng nhập tên khoản.', 100, 'Tên khoản tối đa 100 ký tự.'),
  ...signedAmount,
  reason: requiredText('Vui lòng nhập lý do.', 200, 'Lý do tối đa 200 ký tự.'),
});
export const editItemSchema = object({ ...signedAmount, reason: requiredText('Vui lòng nhập lý do.', 200, 'Lý do tối đa 200 ký tự.') });
export const attendanceAddSchema = object({ date: dateField('Chọn ngày trong kỳ, từ ngày vào làm đến hôm nay.') });
