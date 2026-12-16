# shop-invites: Mời nhân viên vào cửa hàng bằng mã mời

needs: auth, team-workspace

## Luật
- R1: Chỉ chủ cửa hàng xem và tạo mã mời (nhân viên 403); mỗi cửa hàng có đúng một mã còn hiệu lực, tạo mã mới thì mã cũ hết hiệu lực.
- R2: Mã gồm 8 ký tự không dễ nhầm; nhận chữ thường, dấu cách, gạch ngang; mã sai, mã cũ hoặc sai dạng trả 404 `Mã mời không đúng hoặc đã hết hạn.`
- R3: Vào cửa hàng bằng mã: người mới nhận vai Nhân viên; người đã ở trong cửa hàng giữ nguyên vai; xem trước mã cho biết đã là thành viên chưa.
- R4: Tối đa 20 cửa hàng mỗi người và 50 thành viên mỗi cửa hàng (400).
- R5: Mọi API cần đăng nhập (401).
- R6: Cửa hàng chỉ có vai Nhân viên để giao: tạo tài khoản (`POST /api/workspace/accounts`) hay đổi vai thành viên với vai khác (kể cả `manager`) trả 400 `Vai trò không hợp lệ.`

## Cần phán đoán
–
