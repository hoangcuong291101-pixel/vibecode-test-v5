# deals: Cơ hội bán hàng theo giai đoạn

needs: auth, team-workspace, contacts

## Luật
- R1: Cơ hội gắn một khách cùng nhóm; tên bắt buộc, giá trị VND số nguyên ≥ 0, ngày dự kiến chốt và ghi chú tuỳ chọn, người phụ trách là thành viên nhóm (mặc định người tạo).
- R2: Quyền như khách: mọi thành viên xem; `member` chỉ sửa/xoá/kéo cơ hội mình phụ trách; `owner`/`manager` làm mọi cơ hội, đổi người phụ trách.
- R3: Nhóm mới có 6 giai đoạn mặc định (Mới, Đã liên hệ, Báo giá, Thương lượng = `open`; Thắng = `won`; Thua = `lost`); `owner`/`manager` đổi tên, thêm (tối đa 10 giai đoạn mở), xếp lại, xoá giai đoạn mở khi không còn cơ hội; Thắng/Thua không xoá, không đổi loại.
- R4: Kéo thả bằng một lệnh `move` (giai đoạn + vị trí) ghi thứ tự ở server trong một giao dịch; vào Thắng/Thua ghi `closedAt`, kéo ra thì xoá `closedAt`.
- R5: Bảng kanban trả các cột kèm số thẻ và tổng giá trị; lọc theo người phụ trách và tìm theo tên cơ hội/khách không phân biệt dấu.
- R6: Bình luận cơ hội: mọi thành viên thêm được bình luận cho mọi cơ hội cùng nhóm; chỉ người viết (hoặc `owner`/`manager`) sửa/xoá; xoá cơ hội xoá kèm bình luận của cơ hội đó.

## Cần phán đoán
–
