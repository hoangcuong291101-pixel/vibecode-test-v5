# payroll: Kỳ công, tính lương, ứng lương, báo sai, cài đặt cửa hàng và xuất CSV

needs: leave-approval, shift-schedule, staff-accounts, staff-auth, timesheet-notifications

## Luật
- R1: Một lượt chấm công tách giờ thường/tăng ca/lễ/đi muộn; ngày không lịch tính tăng ca từ ngưỡng tối thiểu; lượt mở không cộng giờ; ca qua đêm theo ngày bắt đầu.
- R2: Lương tháng = mức × min(ngày trả, công chuẩn) / công chuẩn; lương giờ theo đơn giá từng ngày; phụ cấp/khấu trừ theo quy tắc, phiên bản và phạm vi; trừ tạm ứng đã duyệt; áp chỉnh sửa của admin.
- R3: Hạn mức ứng = % lương tạm tính tới hôm qua − đơn chờ/đã duyệt, làm tròn xuống 1.000 đ.
- R4: Admin xem mọi đơn ứng, cài đặt và kỳ hiện tại; nhân viên chỉ xem đơn và hạn mức của mình; cần đăng nhập.
- R5: Nhân viên gửi đơn ứng trong hạn mức và số lần mỗi kỳ; bị từ chối khi cửa hàng tắt ứng lương; báo admin theo cài đặt.
- R6: Nhân viên huỷ đơn ứng đang chờ; đơn người khác → 404, đã quyết → 409, admin → 403.
- R7: Admin duyệt/từ chối (lý do ≤ 200 ký tự) khi kỳ chưa chốt công; báo nhân viên; đơn đã duyệt thành khoản "Tạm ứng" trên phiếu lương.
- R8: Danh sách tối đa 4 kỳ; kỳ tự chốt công ở `attClose` và chốt lương ở `payClose` (cron hoặc chạy bù khi đọc), mỗi mốc chỉ một lần.
- R9: Bảng công kỳ đang chạy tính trực tiếp, kỳ đã chốt đọc từ ảnh chụp; nhân viên chỉ thấy dòng của mình; CSV chỉ admin.
- R10: Phiếu lương có từ `attClose`; admin sửa/xoá/thêm khoản khi đang soát; chốt lương đóng băng phiếu; nhân viên chỉ thấy phiếu của mình.
- R11: Nhân viên báo sai trong hạn sửa; admin đánh dấu đã xử lý kèm phản hồi; hai bên được báo.
- R12: Admin đọc mọi nhóm cài đặt; nhân viên không vào được cài đặt.
- R13: Bật ít nhất một loại lịch; không tắt loại có người đang trong ca; tắt loại thì hồ sơ của loại đó ngừng và bị đăng xuất.
- R14: Lưu từng nhóm cài đặt (mặc định lương, giờ hành chính, phép, ứng, kỳ, thông báo) từ hôm nay, không sửa ngày đã chốt.
- R15: Ca mẫu, ngày lễ, quy tắc lương có phiên bản theo ngày hiệu lực; không sửa ngày lễ của kỳ đã chốt; id không có → 404.
- R16: Mẫu tuần của nhân viên Theo ca và quyền tự sửa ca do admin đặt, chỉ từ ngày còn mở.

## Cần phán đoán
–
