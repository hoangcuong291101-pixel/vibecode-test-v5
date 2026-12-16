# product-catalog: Danh mục, nhà cung cấp và sản phẩm

needs: auth, team-workspace

## Luật
- R1: Chỉ chủ cửa hàng tạo, sửa, xoá danh mục/NCC và tạo, sửa, ngừng bán sản phẩm (nhân viên 403); nhân viên không nhận `costPrice`.
- R2: SKU bỏ trống thì tự sinh `SP-NNNNNN`; SKU, tên danh mục không trùng trong cửa hàng (không phân biệt hoa/thường, 409); không xoá danh mục đang có sản phẩm hoặc NCC đã có phiếu kho (409).
- R3: Dữ liệu nhập (tên, SĐT NCC, giá, ngưỡng sắp hết) kiểm bằng schema; giá và tồn không âm.
- R4: Không xoá sản phẩm, chỉ ngừng bán; tồn kho không sửa qua API sản phẩm; sản phẩm của cửa hàng khác trả 404.
- R5: Mọi API cần đăng nhập (401).

## Cần phán đoán
–
