// Leave requests (#/leave, SPEC O6).
import { z } from 'zod';
import { INVALID_DATA, dateField, object, optionalText, requiredText } from '../../core/pure/timesheet/fields';

export const LEAVE_MESSAGES = {
  start: 'Chọn ngày bắt đầu từ hôm nay.',
  end: 'Chọn ngày kết thúc từ ngày bắt đầu và tối đa 30 ngày.',
  locked: 'Khoảng ngày này thuộc kỳ công đã chốt.',
  overlap: 'Bạn đã có đơn nghỉ trùng những ngày này.',
  noWork: 'Những ngày này bạn không có lịch làm.',
  decision: 'Chọn một quyết định.',
  decisionLocked: 'Đơn thuộc kỳ công đã chốt, chỉ từ chối được.',
  decisionClocked: 'Đã có lượt chấm công trong khoảng nghỉ.',
  notPending: 'Đơn này không còn chờ duyệt.',
  noPaid: (left: number) => 'Không đủ ngày phép có lương (còn ' + left + ' ngày).',
  notFound: 'Không tìm thấy đơn này.',
  inactive: 'Tài khoản đang ngừng hoạt động.',
};
export function leaveRequestSchema(today: string) {
  return object({
    start: dateField(LEAVE_MESSAGES.start).refine(value => value >= today, LEAVE_MESSAGES.start),
    end: dateField(LEAVE_MESSAGES.end),
    reason: requiredText('Vui lòng nhập lý do nghỉ.', 500, 'Lý do tối đa 500 ký tự.'),
  }).superRefine((value, ctx) => {
    const days = (Date.parse(value.end) - Date.parse(value.start)) / 864e5;
    if (days < 0 || days >= 30) ctx.addIssue({ code: 'custom', path: ['end'], message: LEAVE_MESSAGES.end });
  });
}
export const leaveReviewSchema = object({
  decision: z.enum(['paid', 'unpaid', 'rejected'], { error: LEAVE_MESSAGES.decision }),
  note: optionalText(200, 'Ghi chú tối đa 200 ký tự.'),
}).superRefine((value, ctx) => {
  if (value.decision === 'rejected' && !value.note) ctx.addIssue({ code: 'custom', path: ['note'], message: 'Vui lòng nhập lý do từ chối.' });
});
export { INVALID_DATA };
