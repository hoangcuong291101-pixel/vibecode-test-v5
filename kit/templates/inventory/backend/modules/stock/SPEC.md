# stock: Tồn kho, phiếu nhập xuất, sổ kho và kiểm kho

needs: auth, team-workspace, product-catalog

## Luật
- R1: Phiếu nhập/xuất và huỷ phiếu cập nhật tồn kho nguyên tử, ghi sổ kho và chặn tồn âm (409 `Không đủ hàng`); phiếu nhập từ NCC cập nhật giá nhập.
- R2: Kiểm kho lưu số đếm; cân bằng tạo tối đa 1 phiếu nhập điều chỉnh tăng và 1 phiếu xuất điều chỉnh giảm, bỏ qua dòng chưa đếm; khớp hết thì chỉ chuyển `balanced`.
- R3: Nhân viên chỉ tạo phiếu nhập từ NCC, phiếu kiểm và lưu số đếm; xuất kho, điều chỉnh, huỷ phiếu, cân bằng, huỷ phiếu kiểm chỉ chủ cửa hàng (403); nhân viên không thấy giá vốn, kể cả trong CSV.
- R4: Dòng phiếu 1–100, không trùng sản phẩm, số lượng nguyên dương; lý do khớp loại phiếu; phiếu nhập từ NCC cần NCC.
- R5: Không huỷ phiếu nhập khi hàng đã bán (409); huỷ lại phiếu đã huỷ trả 409.
- R6: Mọi API cần đăng nhập (401).

## Cần phán đoán
–
