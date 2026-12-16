# Quản lý sản phẩm và kho

Ứng dụng bán hàng tại quầy (POS) và quản lý kho cho cửa hàng bán lẻ nhỏ: in phiếu A5/K80, nhập/xuất kho, kiểm kho và cân bằng tự động, quản lý khách hàng, báo cáo doanh thu và lãi gộp.

## Vai người dùng
- `owner`: Chủ cửa hàng — toàn quyền sản phẩm, giá nhập, kho, kiểm kho, báo cáo, cài đặt cửa hàng và thành viên.
- `member`: Nhân viên — bán hàng, in phiếu, thêm/sửa khách hàng, nhập từ nhà cung cấp, kiểm đếm; không xem giá nhập, lãi gộp và báo cáo.

## Tính năng
| Tính năng | Backend | Frontend |
|---|---|---|
| Tài khoản & phiên | [SPEC.md](../backend/modules/auth/SPEC.md) | [SPEC.md](../web-app-frontend/modules/auth/SPEC.md) |
| Hồ sơ cá nhân | [SPEC.md](../backend/modules/account/SPEC.md) | [SPEC.md](../web-app-frontend/modules/account/SPEC.md) |
| Tải ảnh | [SPEC.md](../backend/modules/file-upload/SPEC.md) | [SPEC.md](../web-app-frontend/modules/file-upload/SPEC.md) |
| Cửa hàng & thành viên | [SPEC.md](../backend/modules/team-workspace/SPEC.md) | [SPEC.md](../web-app-frontend/modules/team-workspace/SPEC.md) |
| Mời nhân viên bằng mã | [SPEC.md](../backend/modules/shop-invites/SPEC.md) | – |
| Khung cửa hàng & điều hướng | – | [SPEC.md](../web-app-frontend/modules/shop-shell/SPEC.md) |
| Danh mục, NCC & sản phẩm | [SPEC.md](../backend/modules/product-catalog/SPEC.md) | [SPEC.md](../web-app-frontend/modules/product-catalog/SPEC.md) |
| Tồn kho, phiếu kho & kiểm kho | [SPEC.md](../backend/modules/stock/SPEC.md) | [SPEC.md](../web-app-frontend/modules/stock/SPEC.md) |
| Bán hàng POS, đơn & khách hàng | [SPEC.md](../backend/modules/sales-pos/SPEC.md) | [SPEC.md](../web-app-frontend/modules/sales-pos/SPEC.md) |
| Tổng quan & báo cáo | [SPEC.md](../backend/modules/reports/SPEC.md) | [SPEC.md](../web-app-frontend/modules/reports/SPEC.md) |
