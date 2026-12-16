# deals: kiểm bằng máy

- R1 · type: `contract.ts` `CreateDealSchema`, `UpdateDealSchema` — `title` 1..150 ký tự, `value` số nguyên ≥ 0, `expectedCloseDate` `YYYY-MM-DD` tuỳ chọn, `note` ≤ 2000 ký tự, `contactId` bắt buộc → `deals.schema.ts`
- R1 · test: R1 tạo cơ hội thiếu tên, `value < 0` hoặc `contactId` ngoài nhóm → 400; mặc định `ownerId` là người tạo → `tests/deals.route.test.ts`
- R2 · test: R2 `member` sửa/xoá/kéo cơ hội người khác → 403; `member` đổi `ownerId` → 403; `owner`/`manager` thao tác mọi cơ hội → 200 → `tests/deals.route.test.ts`
- R3 · type: `contract.ts` `StageKindSchema` — `kind` enum `open | won | lost`, tối đa 10 giai đoạn `open` → `deals.schema.ts`
- R3 · test: R3 nhóm mới tự khởi tạo 6 giai đoạn mặc định; `member` sửa/thêm/xoá/xếp giai đoạn → 403; vượt 10 giai đoạn `open` → 400; xoá giai đoạn còn cơ hội → 409; xoá/đổi loại `won`/`lost` → 400 → `tests/deals.route.test.ts`
- R4 · type: `contract.ts` `MoveDealSchema` — `stageId` số nguyên dương, `position` số nguyên ≥ 0 → `deals.schema.ts`
- R4 · test: R4 `move` cập nhật giai đoạn + thứ tự trong transaction; vào `won`/`lost` ghi `closedAt`, kéo ra `open` xoá `closedAt` → `tests/deals.route.test.ts`
- R5 · test: R5 kanban trả đủ cột kèm `count` và `totalValue`, lọc `ownerId` và tìm `q` không phân biệt dấu theo tên cơ hội/khách → `tests/deals.route.test.ts`
- R6 · type: `contract.ts` `CreateCommentSchema` — `content` 1..2000 ký tự → `deals.schema.ts`
- R6 · test: R6 mọi thành viên thêm bình luận cùng nhóm → 201; `member` sửa/xoá bình luận người khác → 403; xoá cơ hội xoá kèm bình luận → `tests/deals.route.test.ts`
