# staff-accounts: Hồ sơ nhân viên và tài khoản do admin cấp

needs: staff-auth

## Luật
- R1: Chỉ admin xem danh sách nhân viên (`#/people`); không bao giờ trả mật khẩu.
- R2: Tạo hồ sơ: bỏ trống cả tên đăng nhập và mật khẩu thì chỉ tạo hồ sơ, điền một ô thì báo ô còn thiếu; tên đăng nhập không trùng; mức lương và mẫu ca có ngày hiệu lực hợp lệ.
- R3: Sửa hồ sơ: đổi mật khẩu hoặc ngừng hoạt động thì khoá tài khoản và thu hồi mọi phiên; không ngừng người đang trong ca (409); mức lương mới chỉ vào kỳ chưa chốt công.

## Cần phán đoán
–
