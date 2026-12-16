# Checklist công việc nhóm

Ứng dụng quản lý công việc theo nhóm, cho phép chia việc, theo dõi tiến độ qua Danh sách, Theo hạn hoặc Kanban, trao đổi qua bình luận kèm ảnh, nhận thông báo trong ứng dụng và lưu ghi chú cá nhân.

## Vai người dùng
- `owner`: Chủ nhóm — toàn quyền cài đặt nhóm, quản lý thành viên, chuyển quyền chủ nhóm và xoá nhóm.
- `manager`: Quản lý — xem mọi việc trong nhóm, quản lý trạng thái, nhãn, lời mời và xoá bình luận bất kỳ.
- `member`: Thành viên — xem và thao tác các việc được giao cho mình, bình luận và cập nhật việc con.

## Tính năng
| Tính năng | Backend | Frontend |
|---|---|---|
| Tài khoản & phiên | [SPEC.md](../backend/modules/auth/SPEC.md) | [SPEC.md](../web-app-frontend/modules/auth/SPEC.md) |
| Hồ sơ cá nhân | [SPEC.md](../backend/modules/account/SPEC.md) | [SPEC.md](../web-app-frontend/modules/account/SPEC.md) |
| Tải ảnh | [SPEC.md](../backend/modules/file-upload/SPEC.md) | [SPEC.md](../web-app-frontend/modules/file-upload/SPEC.md) |
| Nhóm & thành viên | [SPEC.md](../backend/modules/team-workspace/SPEC.md) | [SPEC.md](../web-app-frontend/modules/team-workspace/SPEC.md) |
| Thông báo | [SPEC.md](../backend/modules/notifications/SPEC.md) | [SPEC.md](../web-app-frontend/modules/notifications/SPEC.md) |
| Công việc nhóm & Việc của tôi | [SPEC.md](../backend/modules/task-checklist/SPEC.md) | [SPEC.md](../web-app-frontend/modules/task-checklist/SPEC.md) |
| Ghi chú cá nhân | [SPEC.md](../backend/modules/personal-notes/SPEC.md) | [SPEC.md](../web-app-frontend/modules/personal-notes/SPEC.md) |
