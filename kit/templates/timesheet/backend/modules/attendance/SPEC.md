# attendance: Chấm công vào/ra ca, bảng chấm công hôm nay, admin nhập giờ

needs: leave-approval, staff-accounts, staff-auth, timesheet-notifications

## Luật
- R1: Bảng hôm nay (admin) xếp mọi người vào 4 cột; hết ca chưa vào thì "vắng". Nhân viên chỉ thấy thẻ của mình, tuần này, giờ công kỳ và phép còn lại.
- R2: Một lượt chấm công mỗi người mỗi ngày (ca qua đêm thuộc ngày bắt đầu); nhân viên chỉ chấm cho mình; tính đi muộn theo phút cho phép, tăng ca khi ra muộn; không đóng lượt mở quá 24 giờ; gửi thông báo `clock`/`late` theo cài đặt; người đã nghỉ việc bị từ chối.
- R3: Chỉ admin nhập giờ một ngày; sửa lượt có sẵn cần lý do và lưu là "manual"; không nhập trước ngày bắt đầu làm.

## Cần phán đoán
–
