# deals (frontend): kiểm bằng máy

- U1 · test: U1 màn `/deals` render các cột kanban kèm số thẻ + tổng VND, lọc "Của tôi"/người phụ trách và tìm kiếm, kéo thả gọi `move` và hoàn lại khi lỗi → `tests/deals-ui.test.ts`, `screens/DealsBoardScreen.tsx`
- U2 · test: U2 sheet thêm/sửa parse gõ tắt VND (`15tr`, `500k`), chọn khách có tìm kiếm; `/deals/:id` đổi giai đoạn, sửa/xoá có xác nhận, thêm/sửa/xoá bình luận và hiện ghi chú/nhắc việc của khách → `tests/deals-ui.test.ts`, `components/DealSheet.tsx`, `screens/DealDetailScreen.tsx`
- U3 · test: U3 màn `/settings/pipeline` chỉ cho `owner`/`manager` đổi tên, thêm, xếp lại giai đoạn mở và quản lý nhãn → `tests/deals-ui.test.ts`, `screens/PipelineSettingsScreen.tsx`
- lint: `npm run ui-lint` đạt 0 FAIL
