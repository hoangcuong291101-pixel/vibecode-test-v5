# deals (frontend)

needs: auth, team-workspace, contacts

## Luật
- U1: Màn Cơ hội là kanban kéo thả (cập nhật lạc quan, lỗi thì hoàn lại), đầu cột có số thẻ + tổng VND; lọc "Của tôi"/người phụ trách, ô tìm.
- U2: Sheet thêm/sửa cơ hội chọn khách (tìm được), giá trị VND gõ tắt (vd 15tr, 500k), ngày dự kiến, ghi chú; trang chi tiết `/deals/:id` cho phép đổi giai đoạn, sửa/xoá (có xác nhận), thêm/sửa/xoá bình luận cơ hội và xem ghi chú/nhắc việc của khách.
- U3: Màn Giai đoạn & nhãn (chỉ `owner`/`manager`): đổi tên, thêm, xếp lại giai đoạn mở; quản lý nhãn khách.

## Cần phán đoán
Câu chữ khi chặn xoá giai đoạn còn cơ hội.
