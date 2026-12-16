// Salary advances (#/advances, SPEC O8).
import { moneyField, object, optionalText, requiredText } from '../../core/pure/timesheet/fields';

export const ADVANCE_MESSAGES = {
  off: 'Quán chưa bật ứng lương.',
  noCount: 'Bạn đã dùng hết số lần ứng trong kỳ.',
  locked: 'Kỳ lương đã chốt.',
  notPending: 'Đơn này không còn chờ duyệt.',
  notFound: 'Không tìm thấy đơn này.',
  inactive: 'Tài khoản đang ngừng hoạt động.',
};
export const overLimit = (left: string) => 'Vượt hạn mức, tối đa ' + left + '.';
export const advanceRequestSchema = object({
  amount: moneyField('Số tiền'),
  reason: requiredText('Vui lòng nhập lý do.', 500, 'Lý do tối đa 500 ký tự.'),
});
export const advanceRejectSchema = object({ note: requiredText('Vui lòng nhập lý do từ chối.', 200, 'Tối đa 200 ký tự.') });
export const optionalNoteSchema = object({ note: optionalText(200, 'Tối đa 200 ký tự.') });
