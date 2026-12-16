# overview: kiểm bằng máy

- R1 · type: `contract.ts` `OverviewResponseSchema` — `openCount`, `openValue`, `wonCountThisMonth`, `wonValueThisMonth`, `newContactsThisMonth`, `stages[]`, `followUps[]` → `overview.schema.ts`
- R1 · test: R1 tổng hợp đúng số cơ hội + tổng giá trị theo từng giai đoạn mở, tổng đang mở, doanh số + số Thắng trong tháng hiện tại (theo `closedAt` UTC+7), số khách mới tháng này → `tests/overview.route.test.ts`
- R2 · test: R2 trả tối đa 10 nhắc việc hôm nay và quá hạn của người gọi, sắp quá hạn lên trước → `tests/overview.route.test.ts`
- R3 · test: R3 tham số `scope=mine` chỉ tính cơ hội/khách người gọi phụ trách; `scope=team` (mặc định) tính toàn nhóm → `tests/overview.route.test.ts`
