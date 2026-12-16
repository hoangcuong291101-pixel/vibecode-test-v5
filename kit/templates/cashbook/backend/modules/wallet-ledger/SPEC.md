# wallet-ledger: Ví, hạng mục, giao dịch thu/chi/chuyển ví và giao dịch định kỳ

needs: auth

## Luật
- R1: Ví thuộc riêng từng người (404 với ví người khác); tên không trùng trong một người; số dư tính từ số dư đầu và các giao dịch; ví đã có giao dịch không xoá được, chỉ ẩn.
- R2: Hạng mục thu/chi không đổi loại sau khi tạo; hạng mục đang được dùng không xoá được, chỉ ẩn.
- R3: Giao dịch chỉ dùng ví và hạng mục của chính người đó, đúng loại; chuyển ví cần hai ví khác nhau và không tính vào thu/chi; giao dịch công nợ không sửa/xoá trực tiếp; tìm kiếm không dấu.
- R4: Định kỳ (ngày/tuần/tháng) tự ghi các lần đến hạn khi mở ứng dụng, không ghi bù lúc tạm dừng, ngày 31 chốt về cuối tháng, không quá ngày kết thúc.
- R5: Xuất CSV theo đúng bộ lọc hiện tại.

## Cần phán đoán
- Ngày "hôm nay" là ngày Việt Nam (UTC+7), do máy chủ quyết định.
