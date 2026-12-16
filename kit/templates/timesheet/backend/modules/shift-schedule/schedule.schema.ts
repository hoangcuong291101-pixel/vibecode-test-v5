// Schedule day card (#/schedule): own hours for one office day, people in a shift on one day (SPEC O2).
import { z } from 'zod';
import { idField, object, timeField } from '../../core/pure/timesheet/fields';

export const SCHEDULE_MESSAGES = {
  dayLocked: 'Chỉ sửa được ngày từ hôm nay trong kỳ công đang mở.',
  holiday: 'Ngày lễ không đặt giờ riêng.',
  noRight: 'Bạn không có quyền sửa ca ngày này.',
  otherShift: 'Người này đã có ca khác ngày này.',
  clockedIn: 'Không bỏ được: người này đã chấm công ngày này.',
  onLeave: 'Người này nghỉ ngày này.',
  notShift: 'Nhân viên này không thuộc lịch theo ca.',
  templateOff: 'Ca mẫu không áp dụng ngày này.',
  notInShift: 'Người này không có trong ca này.',
  pick: 'Chọn một nhân viên để thêm.',
};
export const dayHoursSchema = object({
  start: timeField('Giờ kết thúc phải sau giờ bắt đầu.'),
  end: timeField('Giờ kết thúc phải sau giờ bắt đầu.'),
}).refine(value => value.end > value.start, { path: ['end'], message: 'Giờ kết thúc phải sau giờ bắt đầu.' });
// Add or remove one person in one shift of one day.
export const rosterChangeSchema = object({
  templateId: idField,
  employeeId: z.number({ error: SCHEDULE_MESSAGES.pick }).int(SCHEDULE_MESSAGES.pick).positive(SCHEDULE_MESSAGES.pick),
});
