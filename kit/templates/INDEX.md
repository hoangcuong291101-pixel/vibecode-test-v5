<!-- Tự động sinh bởi kit/tools/gen-index.mjs. Không sửa tay. -->
# INDEX: Các template (`templates/`)

## `starter` — Dự án trống

Khung trống để bắt đầu từ con số không: thanh trên cùng, giao diện sáng tối, chưa có đăng nhập.

- Module: *(không có)*

## `team-checklist` — Checklist công việc nhóm

Giao việc trong nhóm với trạng thái tuỳ chỉnh, Kanban, việc con, bình luận và thông báo.

| Module | Phía | Mô tả | Needs |
|---|---|---|---|
| `account` | BE+FE | Hồ sơ cá nhân, mật khẩu và ảnh đại diện | auth, file-upload, team-workspace |
| `auth` | BE+FE | Đăng ký, đăng nhập và quản lý phiên | — |
| `file-upload` | BE+FE | Tải lên, đọc và xoá tệp ảnh trên R2 | — |
| `notifications` | BE+FE | Thông báo trong ứng dụng | auth, team-workspace |
| `personal-notes` | BE+FE | Ghi chú cá nhân | — |
| `task-checklist` | BE+FE | Công việc nhóm, việc con, bình luận, nhãn và Việc của tôi | auth, team-workspace, file-upload |
| `team-workspace` | BE+FE | Nhóm, vai trò, thành viên và lời mời | auth |

- Submodules: `auth--team-workspace`, `file-upload--task-checklist`, `task-checklist--notifications`, `task-checklist--team-workspace`, `team-workspace--file-upload`, `team-workspace--notifications`

## `timesheet` — Chấm công và tính lương

Quản lý lịch làm việc hành chính và theo ca, chấm công, đơn xin nghỉ, ứng lương và tính lương tự động theo kỳ.

| Module | Phía | Mô tả | Needs |
|---|---|---|---|
| `attendance` | BE+FE | Chấm công vào/ra ca, bảng chấm công hôm nay, admin nhập giờ | leave-approval, staff-accounts, staff-auth, timesheet-notifications, shift-schedule |
| `auth` | BE+FE | Đăng ký, đăng nhập và quản lý phiên | — |
| `leave-approval` | BE+FE | Đơn xin nghỉ có lương / không lương và xét duyệt | staff-accounts, staff-auth, timesheet-notifications, shift-schedule |
| `payroll` | BE+FE | Kỳ công, tính lương, ứng lương, báo sai, cài đặt cửa hàng và xuất CSV | leave-approval, shift-schedule, staff-accounts, staff-auth, timesheet-notifications, attendance |
| `shift-schedule` | BE+FE | Lịch làm việc Hành chính và Theo ca | staff-accounts, staff-auth, leave-approval |
| `staff-accounts` | BE+FE | Hồ sơ nhân viên và tài khoản do admin cấp | staff-auth |
| `staff-auth` | BE+FE | Đăng nhập bằng tên đăng nhập cho admin và nhân viên (không đăng ký công khai) | auth, staff-accounts |
| `timesheet-notifications` | BE+FE | Thông báo trong ứng dụng (admin dùng hộp thư chung, nhân viên hộp thư riêng) | staff-auth |

## `cashbook` — Sổ thu chi

Ghi thu chi hằng ngày trong vài giây, quản lý nhiều ví, ngân sách tháng, mục tiêu tiết kiệm, công nợ và báo cáo.

| Module | Phía | Mô tả | Needs |
|---|---|---|---|
| `account` | BE+FE | Hồ sơ cá nhân, mật khẩu và ảnh đại diện | auth, file-upload, team-workspace |
| `auth` | BE+FE | Đăng ký, đăng nhập và quản lý phiên | — |
| `budgets-goals` | BE+FE | Ngân sách tháng theo hạng mục chi và mục tiêu tiết kiệm | auth, wallet-ledger |
| `debts` | BE+FE | Công nợ cho vay / đi vay và các lần trả | auth, wallet-ledger |
| `file-upload` | BE+FE | Tải lên, đọc và xoá tệp ảnh trên R2 | — |
| `reports` | BE+FE | Số liệu tổng quan và báo cáo thu chi theo kỳ | auth, wallet-ledger, budgets-goals, debts |
| `team-workspace` | BE+FE | Nhóm, vai trò, thành viên và lời mời | auth |
| `wallet-ledger` | BE+FE | Ví, hạng mục, giao dịch thu/chi/chuyển ví và giao dịch định kỳ | auth |

## `hr-management` — Quản lý nhân sự & tuyển dụng

Đăng tin tuyển dụng lên trang công khai, nhận hồ sơ và CV, kéo ứng viên qua bảng kanban, lên lịch phỏng vấn và chấm phiếu đánh giá, quản lý hồ sơ nhân sự.

| Module | Phía | Mô tả | Needs |
|---|---|---|---|
| `account` | BE+FE | Hồ sơ cá nhân, mật khẩu và ảnh đại diện | auth, file-upload, team-workspace |
| `auth` | BE+FE | Đăng ký, đăng nhập và quản lý phiên | — |
| `document-upload` | BE | — | team-workspace |
| `employees` | BE+FE | — | team-workspace, recruiting, document-upload |
| `file-upload` | BE+FE | Tải lên, đọc và xoá tệp ảnh trên R2 | — |
| `interviews` | BE+FE | — | team-workspace, recruiting |
| `notifications` | BE+FE | Thông báo trong ứng dụng | auth, team-workspace |
| `recruiting` | BE+FE | — | team-workspace, document-upload, auth |
| `team-workspace` | BE+FE | Nhóm, vai trò, thành viên và lời mời | auth |

- Submodules: `auth--team-workspace`, `document-upload--recruiting`, `team-workspace--document-upload`, `team-workspace--file-upload`, `team-workspace--notifications`, `team-workspace--recruiting`

## `inventory` — Quản lý sản phẩm và kho

Bán hàng tại quầy (POS), in phiếu A5/K80, nhập/xuất kho, kiểm kho và cân bằng, khách hàng, báo cáo doanh thu và lãi gộp cho cửa hàng bán lẻ nhỏ.

| Module | Phía | Mô tả | Needs |
|---|---|---|---|
| `account` | BE+FE | Hồ sơ cá nhân, mật khẩu và ảnh đại diện | auth, file-upload, team-workspace |
| `auth` | BE+FE | Đăng ký, đăng nhập và quản lý phiên | — |
| `file-upload` | BE+FE | Tải lên, đọc và xoá tệp ảnh trên R2 | — |
| `product-catalog` | BE+FE | Danh mục, nhà cung cấp và sản phẩm | auth, team-workspace |
| `reports` | BE+FE | Tổng quan cửa hàng và báo cáo doanh thu, lãi gộp | auth, team-workspace, product-catalog, stock, sales-pos |
| `sales-pos` | BE+FE | Bán hàng POS, đơn hàng, khách hàng và cài đặt phiếu in | auth, team-workspace, product-catalog, stock |
| `shop-invites` | BE | Mời nhân viên vào cửa hàng bằng mã mời | auth, team-workspace |
| `shop-shell` | FE | — | auth, team-workspace, product-catalog, stock, sales-pos, shop-invites |
| `stock` | BE+FE | Tồn kho, phiếu nhập xuất, sổ kho và kiểm kho | auth, team-workspace, product-catalog |
| `team-workspace` | BE+FE | Nhóm, vai trò, thành viên và lời mời | auth |

- Submodules: `auth--team-workspace`

## `crm-mini` — CRM mini

Sổ khách hàng và bảng cơ hội bán hàng cho nhóm bán hàng 2–15 người hoặc người bán hàng cá nhân: theo dõi khách hàng, cơ hội theo giai đoạn, lịch sử chăm sóc và nhắc gọi lại.

| Module | Phía | Mô tả | Needs |
|---|---|---|---|
| `account` | BE+FE | Hồ sơ cá nhân, mật khẩu và ảnh đại diện | auth, file-upload, team-workspace |
| `auth` | BE+FE | Đăng ký, đăng nhập và quản lý phiên | — |
| `contacts` | BE+FE | Khách hàng, nhãn và lịch sử chăm sóc | auth, team-workspace |
| `deals` | BE+FE | Cơ hội bán hàng theo giai đoạn | auth, team-workspace, contacts |
| `file-upload` | BE+FE | Tải lên, đọc và xoá tệp ảnh trên R2 | — |
| `follow-ups` | BE+FE | Nhắc gọi lại | auth, team-workspace, contacts |
| `overview` | BE+FE | Số liệu tổng quan | auth, team-workspace, contacts, deals, follow-ups |
| `team-workspace` | BE+FE | Nhóm, vai trò, thành viên và lời mời | auth |
