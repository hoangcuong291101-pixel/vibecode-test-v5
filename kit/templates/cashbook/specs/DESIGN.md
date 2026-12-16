# Thiết kế giao diện

## Phong cách
Cảm giác app ngân hàng sáng sủa, tin cậy: nền xám rất nhạt, sidebar trùng nền trang (thu gọn được, 4 nhóm Tổng quan / Sổ sách / Kế hoạch / Thiết lập), thẻ trắng bo lớn, tiêu đề màn lớn. Chỗ đậm duy nhất là hàng thẻ ví nhiều màu; còn lại trung tính, chủ đạo xanh dương. Thu xanh lá, chi đỏ, luôn kèm dấu + / −; số căn phải, chữ số đều. Đăng nhập/đăng ký chia đôi. Điện thoại: drawer menu + nút nổi thêm giao dịch.

## Token
Xem `web-app-frontend/core/styles/theme.css`.

## Màn hình
| Route | Sketch | Module |
|---|---|---|
| `/sign-in` | [index.html](../sketch/index.html) | `auth` |
| `/sign-up` | [index.html](../sketch/index.html) | `auth` |
| `/` | [index.html](../sketch/index.html) | `reports` |
| `/transactions` | [index.html](../sketch/index.html) | `wallet-ledger` |
| `/wallets` | [index.html](../sketch/index.html) | `wallet-ledger` |
| `/debts` | [index.html](../sketch/index.html) | `debts` |
| `/budgets` | [index.html](../sketch/index.html) | `budgets-goals` |
| `/goals` | [index.html](../sketch/index.html) | `budgets-goals` |
| `/reports` | [index.html](../sketch/index.html) | `reports` |
| `/categories` | [index.html](../sketch/index.html) | `wallet-ledger` |
| `/account` | [index.html](../sketch/index.html) | `account` |

## Ảnh tham khảo
`template_dev/reference/cashbook/images/` (07 Mophy: chuẩn giao diện chung; 08: đăng nhập chia đôi; 03, 04: ngân sách và donut hạng mục; 05, 06: sheet thêm giao dịch).
