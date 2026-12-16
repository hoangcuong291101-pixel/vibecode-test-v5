# team-workspace: Nhóm, vai trò, thành viên và lời mời

needs: auth

## Luật
- R1: Tạo, sửa, xoá nhóm và chuyển quyền chủ nhóm kiểm tra đúng quyền; luôn giữ chủ nhóm hợp lệ.
- R2: Mời thành viên (có sẵn hoặc liên kết đăng ký, tối đa 50 thành viên) và xử lý nhận/từ chối/thu hồi.
- R3: Mọi route theo nhóm lấy workspace từ header X-Workspace-Id và từ chối người ngoài nhóm (403).
- R4: Người có quyền mời tạo tài khoản mới vào nhóm với vai trò được phép; người có quyền quản lý thành viên đặt lại mật khẩu và khoá/mở khoá tài khoản do nhóm tạo, không với chủ nhóm hay chính mình.

## Cần phán đoán
–
