# contacts (frontend): kiểm bằng máy

- U1 · test: U1 màn Khách hàng render bảng, tìm kiếm, lọc loại/nhãn/người phụ trách, phân trang, mở sheet thêm khách kiểm lỗi form và gọi API tạo → `tests/contacts-ui.test.ts`, `screens/ContactsScreen.tsx`
- U2 · test: U2 hồ sơ khách `/contacts/:id` render 2 cột (timeline ghi chú + thêm nhanh Gọi/Gặp/Khác; thông tin + cơ hội + nhắc việc), ẩn/hiện nút sửa/xoá theo quyền → `tests/contacts-ui.test.ts`, `screens/ContactDetailScreen.tsx`
- U3 · test: U3 xoá khách hiện xác nhận, lỗi 409 hiện thông báo còn cơ hội đang mở → `tests/contacts-ui.test.ts`, `contacts-ui.ts`
- lint: `npm run ui-lint` đạt 0 FAIL
