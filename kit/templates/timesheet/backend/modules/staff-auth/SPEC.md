# staff-auth: Đăng nhập bằng tên đăng nhập cho admin và nhân viên (không đăng ký công khai)

needs: auth, staff-accounts

## Luật
- R1: Đăng nhập chỉ chuẩn hoá tên đăng nhập, giữ nguyên mật khẩu đã nhập.
- R2: Đăng nhập cấp cookie phiên riêng tư mới, trả thông tin công khai, đăng xuất thu hồi phiên; sai nhiều lần thì khoá tạm.

- R3: Dùng bảng `users`, `sessions` và dịch vụ đăng nhập của module `auth` dùng chung; vai trò admin/nhân viên nằm ở `staff_roles`.

## Cần phán đoán
–
