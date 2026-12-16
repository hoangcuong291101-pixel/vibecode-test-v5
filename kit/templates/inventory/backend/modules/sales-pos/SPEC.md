# sales-pos: Bán hàng POS, đơn hàng, khách hàng và cài đặt phiếu in

needs: auth, team-workspace, product-catalog, stock

## Luật
- R1: Tạo đơn trừ tồn nguyên tử, chụp lại tên, giá, giá vốn, khách tại lúc bán; giảm giá toàn đơn phân bổ vào từng dòng, tổng khớp đúng (dư dồn dòng lớn nhất).
- R2: Huỷ đơn hoàn tồn kho; nhân viên không thấy giá vốn/lãi gộp, không huỷ đơn, không xoá khách, không sửa cài đặt cửa hàng (403).
- R3: Bán vượt tồn (409) hoặc sản phẩm ngừng bán (400), giảm giá lớn hơn tạm tính (400): không tạo đơn, không trừ kho; huỷ lại đơn đã huỷ trả 409.
- R4: SĐT khách chuẩn hoá; trùng SĐT trong cửa hàng trả 409; khách đã có đơn không xoá được (409); tìm khách không dấu.
- R5: Cài đặt phiếu in: khổ `a5`/`k80`, chân phiếu ≤ 3 dòng, ≤ 200 ký tự; mặc định `k80`.
- R6: Mọi API cần đăng nhập (401).

## Cần phán đoán
–
