# contacts: kiểm bằng máy

- R1 · type: `contract.ts` `CreateContactSchema`, `UpdateContactSchema` — `type` enum `person | company`, `name` 1..120 ký tự, `email` định dạng email tuỳ chọn, `phone`/`company` tuỳ chọn, `ownerId` số nguyên dương tuỳ chọn → `contacts.schema.ts`
- R1 · test: R1 tạo khách thiếu tên hoặc email sai dạng → 400; `ownerId` không thuộc nhóm → 400; không truyền `ownerId` → gán người tạo → `tests/contacts.route.test.ts`
- R2 · test: R2 `member` sửa/xoá khách người khác → 403; `member` đổi `ownerId` khách của mình → 403; `owner`/`manager` sửa/xoá và đổi `ownerId` mọi khách → 200 → `tests/contacts.route.test.ts`
- R3 · test: R3 tìm không dấu/hoa thường theo tên/SĐT/email/công ty, lọc `type`/`labelId`/`ownerId`, phân trang `page`/`limit` → trả đúng tập và `total` → `tests/contacts.route.test.ts`
- R4 · type: `contract.ts` `CreateLabelSchema` — tối đa 30 nhãn/nhóm, tên 1..40 ký tự → `contacts.schema.ts`
- R4 · test: R4 `member` tạo/sửa/xoá nhãn → 403; tên trùng không phân biệt dấu/hoa thường → 409; vượt 30 nhãn → 400; xoá nhãn → gỡ khỏi mọi khách → `tests/contacts.route.test.ts`
- R5 · type: `contract.ts` `CreateNoteSchema` — `type` enum `call | meeting | other`, `content` 1..2000 ký tự, `notedAt` ISO datetime tuỳ chọn → `contacts.schema.ts`
- R5 · test: R5 `member` thêm ghi chú cho khách người khác → 201; `member` sửa/xoá ghi chú người khác → 403; danh sách sắp `notedAt` mới nhất trước → `tests/contacts.route.test.ts`
- R6 · test: R6 xoá khách còn cơ hội `open` → 409; xoá khách chỉ còn cơ hội `won`/`lost` hoặc không có cơ hội → 200 và xoá kèm ghi chú + nhắc việc → `tests/contacts.route.test.ts`
- R7 · test: R7 thành viên rời nhóm → khách giữ nguyên và trả `ownerLeft: true` → `tests/contacts.route.test.ts`
