# follow-ups: kiểm bằng máy

- R1 · type: `contract.ts` `CreateFollowUpSchema`, `UpdateFollowUpSchema` — `title` 1..150 ký tự, `contactId` bắt buộc, `dueDate` `YYYY-MM-DD`, `dueTime` `HH:MM` tuỳ chọn, `ownerId` tuỳ chọn → `follow-ups.schema.ts`
- R1 · test: R1 tạo nhắc thiếu tiêu đề hoặc `contactId` ngoài nhóm → 400; mặc định `ownerId` là người tạo → `tests/follow-ups.route.test.ts`
- R2 · test: R2 `member` tạo nhắc cho người khác hoặc sửa/xoá/đánh dấu nhắc người khác → 403; `owner`/`manager` giao và thao tác mọi nhắc → 200 → `tests/follow-ups.route.test.ts`
- R3 · type: `contract.ts` `FollowUpTabSchema` — enum `today | overdue | upcoming | done` → `follow-ups.schema.ts`
- R3 · test: R3 phân loại tab `today`/`overdue`/`upcoming`/`done` theo ngày giờ VN (UTC+7); mặc định chỉ trả của người gọi; `owner`/`manager` lọc theo `ownerId`; `member` lọc `ownerId` người khác → 403 → `tests/follow-ups.route.test.ts`
- R4 · test: R4 đánh dấu xong ghi `doneAt`; bỏ đánh dấu xoá `doneAt` → `tests/follow-ups.route.test.ts`
