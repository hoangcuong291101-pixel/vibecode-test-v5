# contacts: Khách hàng, nhãn và lịch sử chăm sóc

needs: auth, team-workspace

## Luật
- R1: Khách thuộc nhóm; loại `person`/`company`, tên bắt buộc, SĐT/email/tên công ty tuỳ chọn (email đúng dạng), người phụ trách phải là thành viên nhóm (mặc định người tạo).
- R2: Mọi thành viên xem được mọi khách của nhóm; `member` chỉ sửa/xoá khách mình phụ trách và không đổi người phụ trách; `owner`/`manager` sửa/xoá mọi khách, đổi người phụ trách.
- R3: Danh sách phân trang, tìm theo tên/SĐT/email/công ty không phân biệt dấu và hoa thường, lọc theo loại, nhãn, người phụ trách.
- R4: Nhãn theo nhóm (tối đa 30, tên duy nhất không phân biệt dấu/hoa thường); chỉ `owner`/`manager` tạo/sửa/xoá nhãn; xoá nhãn gỡ khỏi mọi khách.
- R5: Ghi chú chăm sóc loại `call`/`meeting`/`other` có nội dung và thời điểm; mọi thành viên thêm được cho mọi khách; chỉ người viết (hoặc `owner`/`manager`) sửa/xoá; trả về mới nhất trước.
- R6: Không xoá khách còn cơ hội đang mở (409); xoá khách xoá kèm ghi chú và nhắc việc của khách.
- R7: Thành viên rời nhóm: khách họ phụ trách giữ nguyên, trả cờ `ownerLeft` để quản lý giao lại.

## Cần phán đoán
–
