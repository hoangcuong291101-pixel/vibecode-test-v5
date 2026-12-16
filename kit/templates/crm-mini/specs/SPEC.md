# CRM mini

Sổ khách hàng và bảng cơ hội bán hàng cho nhóm bán hàng 2–15 người hoặc người bán hàng cá nhân (nhóm 1 người): ghi ai là khách, cơ hội đang ở giai đoạn nào, đã gọi/gặp khi nào và lúc nào phải gọi lại.

## Vai người dùng
- `owner`: Chủ nhóm — toàn quyền như quản lý, thêm cài đặt nhóm, chuyển quyền chủ, xoá nhóm.
- `manager`: Quản lý — sửa/xoá mọi khách, cơ hội, nhắc việc; đổi người phụ trách; cài giai đoạn và nhãn; mời/tạo tài khoản nhân viên.
- `member`: Nhân viên bán hàng — xem toàn bộ dữ liệu nhóm; sửa/xoá khách, cơ hội mình phụ trách và nhắc việc giao cho mình; thêm ghi chú cho mọi khách, sửa/xoá ghi chú của mình.

## Tính năng
| Tính năng | Backend | Frontend |
|---|---|---|
| Tài khoản & phiên | [SPEC.md](../backend/modules/auth/SPEC.md) | [SPEC.md](../web-app-frontend/modules/auth/SPEC.md) |
| Hồ sơ cá nhân | [SPEC.md](../backend/modules/account/SPEC.md) | [SPEC.md](../web-app-frontend/modules/account/SPEC.md) |
| Tải ảnh đại diện | [SPEC.md](../backend/modules/file-upload/SPEC.md) | [SPEC.md](../web-app-frontend/modules/file-upload/SPEC.md) |
| Nhóm, thành viên & tài khoản nhân viên | [SPEC.md](../backend/modules/team-workspace/SPEC.md) | [SPEC.md](../web-app-frontend/modules/team-workspace/SPEC.md) |
| Khách hàng, nhãn & lịch sử chăm sóc | [SPEC.md](../backend/modules/contacts/SPEC.md) | [SPEC.md](../web-app-frontend/modules/contacts/SPEC.md) |
| Cơ hội bán hàng & giai đoạn | [SPEC.md](../backend/modules/deals/SPEC.md) | [SPEC.md](../web-app-frontend/modules/deals/SPEC.md) |
| Nhắc gọi lại | [SPEC.md](../backend/modules/follow-ups/SPEC.md) | [SPEC.md](../web-app-frontend/modules/follow-ups/SPEC.md) |
| Tổng quan | [SPEC.md](../backend/modules/overview/SPEC.md) | [SPEC.md](../web-app-frontend/modules/overview/SPEC.md) |

## Dữ liệu mẫu
Tài khoản thử `demo / demo123` (chủ nhóm) + 2 nhân viên, ~20 khách, ~15 cơ hội rải đủ giai đoạn, ghi chú và nhắc việc có cả quá hạn/hôm nay/sắp tới.

## Ngoài phạm vi
Thông báo trong app, nhập/xuất CSV, tệp đính kèm, bảng công ty riêng (công ty chỉ là chữ), báo giá/hoá đơn, email/Zalo/SMS, trường tuỳ biến, nhiều pipeline.
