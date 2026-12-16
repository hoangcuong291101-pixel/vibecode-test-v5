# auth: Đăng ký, đăng nhập và quản lý phiên

needs: –

## Luật
- R1: Đăng ký chuẩn hoá tên đăng nhập, băm mật khẩu và từ chối tên đã tồn tại (409).
- R2: Đăng nhập kiểm tra mật khẩu với thông báo lỗi chung và cấp cookie phiên HttpOnly.
- R3: Phiên hết hạn bị từ chối (401), đăng xuất xoá phiên và route bảo vệ yêu cầu phiên hợp lệ.
- R4: Tài khoản bị khoá không đăng nhập được (401 thông báo khoá); đặt lại mật khẩu hoặc khoá tài khoản thu hồi mọi phiên.

## Cần phán đoán
–
