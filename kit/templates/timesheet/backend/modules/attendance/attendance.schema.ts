// Clock in/out and admin time entry (SPEC O3, features/clock-in-out.md).
import { z } from 'zod';
import { isStamp } from '../../core/pure/timesheet/dates';
import { INVALID_DATA, idField, object, optionalText, timeField } from '../../core/pure/timesheet/fields';

export const ATTENDANCE_MESSAGES = {
  alreadyIn: 'Hôm nay đã có lượt chấm công.',
  open: 'Đang có lượt chưa ra ca.',
  notIn: 'Chưa vào ca.',
  over24: 'Lượt mở quá 24 giờ. Admin cần bổ sung giờ ra.',
  outBeforeIn: 'Giờ ra phải sau giờ vào.',
  inactive: 'Nhân viên này đang ngừng hoạt động.',
  locked: 'Kỳ công này đã chốt.',
  inFuture: 'Giờ vào không thể ở tương lai.',
  outRule: 'Giờ ra phải sau giờ vào, trong vòng 24 giờ và không ở tương lai.',
  overlap: 'Lượt này trùng giờ với một lượt khác của nhân viên.',
  reason: 'Vui lòng nhập lý do sửa.',
  addDate: 'Chọn ngày trong kỳ, từ ngày vào làm đến hôm nay.',
  notFound: 'Không tìm thấy nhân viên này.',
};
// Admin clocks someone in or out now; an employee sends no body (themselves).
export const clockSchema = object({ employeeId: idField.optional() });
// Admin types the times of one work day. reason is required when an entry already exists (checked by the service).
export const timeEntrySchema = object({
  inTime: z.string({ error: 'Vui lòng nhập giờ vào.' }).min(1, 'Vui lòng nhập giờ vào.').pipe(timeField('Vui lòng nhập giờ vào.')),
  outAt: z.string({ error: INVALID_DATA }).refine(value => value === '' || isStamp(value), ATTENDANCE_MESSAGES.outRule),
  reason: optionalText(200, 'Lý do tối đa 200 ký tự.'),
});
export type TimeEntryInput = z.output<typeof timeEntrySchema>;
