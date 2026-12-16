# Sổ thu chi

Cá nhân và hộ kinh doanh nhỏ ghi thu chi hằng ngày trong vài giây, biết tiền đang ở ví nào, chi bao nhiêu so với ngân sách tháng, ai nợ mình và mình nợ ai, khoản lặp lại tự ghi đúng hạn, tiết kiệm được bao nhiêu cho từng mục tiêu, và xem báo cáo theo tháng.

## Vai người dùng
- `user`: Chủ sổ — làm mọi thao tác trên dữ liệu của chính mình, không thấy dữ liệu người khác.

## Tính năng
| Tính năng | Backend | Frontend |
|---|---|---|
| Tài khoản & phiên | [SPEC.md](../backend/modules/auth/SPEC.md) | [SPEC.md](../web-app-frontend/modules/auth/SPEC.md) |
| Hồ sơ cá nhân | [SPEC.md](../backend/modules/account/SPEC.md) | [SPEC.md](../web-app-frontend/modules/account/SPEC.md) |
| Tải ảnh đại diện | [SPEC.md](../backend/modules/file-upload/SPEC.md) | [SPEC.md](../web-app-frontend/modules/file-upload/SPEC.md) |
| Nhóm (do module Hồ sơ cần) | [SPEC.md](../backend/modules/team-workspace/SPEC.md) | [SPEC.md](../web-app-frontend/modules/team-workspace/SPEC.md) |
| Ví, giao dịch & định kỳ | [SPEC.md](../backend/modules/wallet-ledger/SPEC.md) | [SPEC.md](../web-app-frontend/modules/wallet-ledger/SPEC.md) |
| Ngân sách & mục tiêu | [SPEC.md](../backend/modules/budgets-goals/SPEC.md) | [SPEC.md](../web-app-frontend/modules/budgets-goals/SPEC.md) |
| Công nợ | [SPEC.md](../backend/modules/debts/SPEC.md) | [SPEC.md](../web-app-frontend/modules/debts/SPEC.md) |
| Tổng quan & báo cáo | [SPEC.md](../backend/modules/reports/SPEC.md) | [SPEC.md](../web-app-frontend/modules/reports/SPEC.md) |

## Ngoài phạm vi
Đa tiền tệ, nhập sao kê, đồng bộ ngân hàng, đầu tư, sổ dùng chung nhiều người.
