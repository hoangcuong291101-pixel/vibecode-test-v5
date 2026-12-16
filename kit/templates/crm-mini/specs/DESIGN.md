# Thiết kế giao diện

## Phong cách
Khung toàn màn: sidebar trái cố định, menu gồm nhóm Bán hàng (Tổng quan, Cơ hội, Khách hàng, Nhắc việc) và mục Thiết lập đóng/mở submenu (Giai đoạn & nhãn, Nhóm, Hồ sơ), chân sidebar có nút Đăng xuất; nền sáng mặc định (có tối), chủ đạo **xanh ngọc/teal**. Kanban là màn chính: cột không viền có tên + số thẻ + tổng giá trị; thẻ trắng viền mảnh (tên cơ hội, khách, giá trị VND, ngày dự kiến chốt, avatar người phụ trách); chip giai đoạn/nhãn pastel; Thắng xanh lá, Thua xám. Chi tiết cơ hội có sửa/xoá và ghi chú/bình luận trực tiếp. Hồ sơ khách 2 cột: trái dòng thời gian chăm sóc + ô thêm ghi chú nhanh, phải thông tin, cơ hội, nhắc việc. Thêm khách/cơ hội/nhắc việc bằng sheet bên phải; chuyển động nhẹ khi kéo thả và mở sheet. Số tiền căn phải, chữ số đều. Điện thoại: drawer menu, kanban cuộn ngang từng cột.

## Token
Xem `web-app-frontend/core/styles/theme.css`.

## Màn hình
| Route | Sketch | Module |
|---|---|---|
| `/sign-in` | [index.html](../sketch/index.html) | `auth` |
| `/sign-up` | [index.html](../sketch/index.html) | `auth` |
| `/` | [index.html](../sketch/index.html) | `overview` |
| `/deals` | [index.html](../sketch/index.html) | `deals` |
| `/deals/:id` | [index.html](../sketch/index.html) | `deals` |
| `/contacts` | [index.html](../sketch/index.html) | `contacts` |
| `/contacts/:id` | [index.html](../sketch/index.html) | `contacts` |
| `/follow-ups` | [index.html](../sketch/index.html) | `follow-ups` |
| `/settings/pipeline` | [index.html](../sketch/index.html) | `deals` |
| `/teams/:id` | [index.html](../sketch/index.html) | `team-workspace` |
| `/account` | [index.html](../sketch/index.html) | `account` |

## Ảnh tham khảo
`template_dev/reference/crm-mini/images/`: 01 kanban cơ hội (`/deals`), 02 tổng quan + việc của tôi (`/`, `/follow-ups`), 03 lưới khách (`/contacts`), 04 cài giai đoạn/nhãn (`/settings/pipeline`), 05 bảng có lọc + phân trang (`/contacts`), 06 danh sách người có avatar (`/teams/:id`). Ý thêm: Pipedrive (tổng giá trị đầu cột), Atomic CRM demo (hồ sơ 2 cột).
