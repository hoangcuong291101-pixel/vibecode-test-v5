# leave-approval: Đơn xin nghỉ có lương / không lương và xét duyệt

needs: staff-accounts, staff-auth, timesheet-notifications

## Luật
- R1: Admin xem mọi đơn (mới nhất trước) kèm số ngày và phép còn lại; nhân viên chỉ xem đơn của mình; cần đăng nhập.
- R2: Số ngày nghỉ = số ngày có lịch trong khoảng (0 ngày → 400); không trùng đơn chờ/đã duyệt; tối đa 30 ngày; chỉ nhân viên gửi; báo admin theo cài đặt.
- R3: Nhân viên huỷ đơn chờ của mình; đơn người khác/không có → 404, đã quyết → 409, admin → 403.
- R4: Admin duyệt có lương (trừ quỹ phép từng năm, không vượt quỹ) hoặc không lương; từ chối cần lý do; không duyệt khi kỳ đã chốt hoặc đã chấm công những ngày đó; báo nhân viên; đơn duyệt rút người khỏi lịch.

## Cần phán đoán
–
