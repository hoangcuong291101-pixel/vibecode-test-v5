-- Dữ liệu mẫu cho CRM mini: demo/demo123 (owner), linh/demo123 (manager), nam/demo123 (member)
INSERT OR IGNORE INTO users (id, username, display_name, password_hash, password_salt, password_iterations, created_at)
VALUES
  (1, 'demo', 'Nguyễn Minh Khang', 'qDTTizQ4o1aQYNIIzQaumZyqJM+Qap3Pj8IvH0k6zkc=', 'RmjQ5/muZt6y+jowJfJHcw==', 100000, datetime('now')),
  (2, 'linh', 'Trần Thị Mỹ Linh', 'qDTTizQ4o1aQYNIIzQaumZyqJM+Qap3Pj8IvH0k6zkc=', 'RmjQ5/muZt6y+jowJfJHcw==', 100000, datetime('now')),
  (3, 'nam', 'Lê Hoàng Nam', 'qDTTizQ4o1aQYNIIzQaumZyqJM+Qap3Pj8IvH0k6zkc=', 'RmjQ5/muZt6y+jowJfJHcw==', 100000, datetime('now'));

INSERT OR IGNORE INTO workspaces (id, name, color, created_by, created_at, updated_at)
VALUES (1, 'Nhóm Kinh Doanh', 'teal', 1, datetime('now'), datetime('now'));

INSERT OR IGNORE INTO workspace_members (workspace_id, user_id, role, joined_at)
VALUES
  (1, 1, 'owner', datetime('now')),
  (1, 2, 'manager', datetime('now')),
  (1, 3, 'member', datetime('now'));

INSERT OR IGNORE INTO deal_stages (id, workspace_id, name, kind, position, created_at)
VALUES
  (1, 1, 'Mới', 'open', 0, datetime('now')),
  (2, 1, 'Đã liên hệ', 'open', 1, datetime('now')),
  (3, 1, 'Báo giá', 'open', 2, datetime('now')),
  (4, 1, 'Thương lượng', 'open', 3, datetime('now')),
  (5, 1, 'Thắng', 'won', 4, datetime('now')),
  (6, 1, 'Thua', 'lost', 5, datetime('now'));

INSERT OR IGNORE INTO contact_labels (id, workspace_id, name, normalized_name, color, created_at)
VALUES
  (1, 1, 'VIP', 'vip', 'teal', datetime('now')),
  (2, 1, 'Doanh nghiệp', 'doanh nghiep', 'blue', datetime('now')),
  (3, 1, 'Tiềm năng', 'tiem nang', 'green', datetime('now')),
  (4, 1, 'Khẩn cấp', 'khan cap', 'red', datetime('now'));

INSERT OR IGNORE INTO contacts (id, workspace_id, type, name, company, phone, email, search_text, owner_id, created_by, created_at, updated_at)
VALUES
  (1, 1, 'person', 'Phạm Quốc Bảo', 'Công ty Ánh Dương', '0901112233', 'bao@anhduong.vn', 'pham quoc bao cong ty anh duong 0901112233 bao@anhduong.vn', 1, 1, datetime('now'), datetime('now')),
  (2, 1, 'company', 'Công ty Minh Phát', 'Công ty Minh Phát', '0283822110', 'contact@minhphat.vn', 'cong ty minh phat 0283822110 contact@minhphat.vn', 1, 1, datetime('now'), datetime('now')),
  (3, 1, 'person', 'Nguyễn Thị Thu Hà', 'Sài Gòn Retail', '0912334455', 'ha@sgretail.vn', 'nguyen thi thu ha sai gon retail 0912334455 ha@sgretail.vn', 2, 1, datetime('now'), datetime('now')),
  (4, 1, 'person', 'Võ Tấn Đạt', 'Vận tải Phương Nam', '0938445566', 'dat@phuongnam.vn', 'vo tan dat van tai phuong nam 0938445566 dat@phuongnam.vn', 3, 1, datetime('now'), datetime('now')),
  (5, 1, 'company', 'Tập đoàn Hoa Sen Xanh', 'Hoa Sen Xanh', '0243998877', 'sales@hoasenxanh.vn', 'tap doan hoa sen xanh 0243998877 sales@hoasenxanh.vn', 2, 2, datetime('now'), datetime('now')),
  (6, 1, 'person', 'Lê Ngọc Ánh', 'Studio Ánh Sáng', '0977665544', 'anh@anhsang.vn', 'le ngoc anh studio anh sang 0977665544 anh@anhsang.vn', 3, 3, datetime('now'), datetime('now')),
  (7, 1, 'person', 'Trương Gia Huy', 'Gia Huy Logistics', '0909887766', 'huy@giahuy.vn', 'truong gia huy gia huy logistics 0909887766 huy@giahuy.vn', 1, 1, datetime('now'), datetime('now')),
  (8, 1, 'company', 'Chuỗi Cà phê Mộc', 'Cà phê Mộc', '0283776655', 'info@caphemoc.vn', 'chuoi ca phe moc 0283776655 info@caphemoc.vn', 2, 2, datetime('now'), datetime('now')),
  (9, 1, 'person', 'Đặng Hữu Phước', 'Nội thất Phước Lộc', '0918776655', 'phuoc@phuocloc.vn', 'dang huu phuoc noi that phuoc loc 0918776655 phuoc@phuocloc.vn', 3, 3, datetime('now'), datetime('now')),
  (10, 1, 'person', 'Hoàng Lan Anh', 'Spa Thảo Mộc', '0903221144', 'lananh@thaomoc.vn', 'hoang lan anh spa thao moc 0903221144 lananh@thaomoc.vn', 1, 1, datetime('now'), datetime('now')),
  (11, 1, 'company', 'Công ty Dược An Khang', 'Dược An Khang', '0283665544', 'muahang@ankhang.vn', 'cong ty duoc an khang 0283665544 muahang@ankhang.vn', 2, 1, datetime('now'), datetime('now')),
  (12, 1, 'person', 'Bùi Văn Thắng', 'Cơ khí Thắng Lợi', '0989112233', 'thang@thangloi.vn', 'bui van thang co khi thang loi 0989112233 thang@thangloi.vn', 3, 3, datetime('now'), datetime('now')),
  (13, 1, 'person', 'Ngô Thanh Thảo', 'Trường Mầm non Nắng Mai', '0908554433', 'thao@nangmai.edu.vn', 'ngo thanh thao truong mam non nang mai 0908554433 thao@nangmai.edu.vn', 1, 1, datetime('now'), datetime('now')),
  (14, 1, 'company', 'Nhà hàng Biển Đông', 'Biển Đông Group', '0283554433', 'booking@biendong.vn', 'nha hang bien dong bien dong group 0283554433 booking@biendong.vn', 2, 2, datetime('now'), datetime('now')),
  (15, 1, 'person', 'Đỗ Minh Quân', 'Công nghệ Quân Việt', '0919223344', 'quan@quanviet.vn', 'do minh quan cong nghe quan viet 0919223344 quan@quanviet.vn', 3, 3, datetime('now'), datetime('now')),
  (16, 1, 'person', 'Tạ Kim Ngân', 'Mỹ phẩm Ngân Hà', '0933112244', 'ngan@nganha.vn', 'ta kim ngan my pham ngan ha 0933112244 ngan@nganha.vn', 1, 1, datetime('now'), datetime('now')),
  (17, 1, 'company', 'Xây dựng Đại Phát', 'Đại Phát Corp', '0243778899', 'duan@daiphat.vn', 'xay dung dai phat dai phat corp 0243778899 duan@daiphat.vn', 2, 2, datetime('now'), datetime('now')),
  (18, 1, 'person', 'Lý Hải Đăng', 'Phòng khám Tâm Đức', '0902998877', 'dang@tamduc.vn', 'ly hai dang phong kham tam duc 0902998877 dang@tamduc.vn', 3, 3, datetime('now'), datetime('now')),
  (19, 1, 'person', 'Phan Thị Bích Ngọc', 'Thời trang Ngọc Châu', '0913445577', 'ngoc@ngocchau.vn', 'phan thi bich ngoc thoi trang ngoc chau 0913445577 ngoc@ngocchau.vn', 1, 1, datetime('now'), datetime('now')),
  (20, 1, 'company', 'Nông sản Sạch Tây Nguyên', 'Tây Nguyên Farm', '0262388990', 'hello@taynguyenfarm.vn', 'nong san sach tay nguyen farm 0262388990 hello@taynguyenfarm.vn', 2, 2, datetime('now'), datetime('now'));

INSERT OR IGNORE INTO contact_label_links (contact_id, label_id)
VALUES
  (1, 1), (1, 3),
  (2, 2), (2, 4),
  (3, 1),
  (5, 1), (5, 2),
  (8, 2), (8, 3),
  (11, 2),
  (14, 1),
  (17, 2), (17, 4);

INSERT OR IGNORE INTO deals (id, workspace_id, contact_id, stage_id, title, value, expected_close_date, note, position, owner_id, closed_at, search_text, created_by, created_at, updated_at)
VALUES
  (1, 1, 1, 1, 'Gói phần mềm quản lý 20 user', 24000000, date('now', '+14 days'), 'Khách mới hỏi qua website', 0, 1, NULL, 'goi phan mem quan ly 20 user pham quoc bao', 1, datetime('now'), datetime('now')),
  (2, 1, 4, 1, 'Thiết bị quét mã kho', 12500000, date('now', '+20 days'), 'Cần báo giá 5 máy', 1, 3, NULL, 'thiet bi quet ma kho vo tan dat', 3, datetime('now'), datetime('now')),
  (3, 1, 6, 1, 'Gói lưu trữ ảnh Studio', 8000000, date('now', '+10 days'), '', 2, 3, NULL, 'goi luu tru anh studio le ngoc anh', 3, datetime('now'), datetime('now')),
  (4, 1, 2, 2, 'Nâng cấp hệ thống bán hàng', 45000000, date('now', '+12 days'), 'Đã gọi khảo sát nhu cầu', 0, 1, NULL, 'nang cap he thong ban hang cong ty minh phat', 1, datetime('now'), datetime('now')),
  (5, 1, 7, 2, 'Phần mềm điều phối vận tải', 32000000, date('now', '+15 days'), 'Hẹn demo thứ 5', 1, 1, NULL, 'phan mem dieu phoi van tai truong gia huy', 1, datetime('now'), datetime('now')),
  (6, 1, 9, 2, 'Website đặt hàng nội thất', 18000000, date('now', '+18 days'), '', 2, 3, NULL, 'website dat hang noi that dang huu phuoc', 3, datetime('now'), datetime('now')),
  (7, 1, 3, 3, 'Triển khai POS cho 4 chi nhánh', 56000000, date('now', '+7 days'), 'Đã gửi báo giá bản v2', 0, 2, NULL, 'trien khai pos cho 4 chi nhanh nguyen thi thu ha', 2, datetime('now'), datetime('now')),
  (8, 1, 8, 3, 'Gói quản lý chuỗi 10 quán', 75000000, date('now', '+9 days'), 'Chờ ban giám đốc duyệt', 1, 2, NULL, 'goi quan ly chuoi 10 quan chuoi ca phe moc', 2, datetime('now'), datetime('now')),
  (9, 1, 10, 3, 'Phần mềm đặt lịch Spa', 15000000, date('now', '+5 days'), '', 2, 1, NULL, 'phan mem dat lich spa hoang lan anh', 1, datetime('now'), datetime('now')),
  (10, 1, 5, 4, 'Hợp đồng ERP doanh nghiệp', 120000000, date('now', '+3 days'), 'Đang thương lượng điều khoản thanh toán', 0, 2, NULL, 'hop dong erp doanh nghiep tap doan hoa sen xanh', 2, datetime('now'), datetime('now')),
  (11, 1, 11, 4, 'Quản lý kho dược phẩm', 68000000, date('now', '+4 days'), 'Chốt xong kỹ thuật, chờ ký', 1, 2, NULL, 'quan ly kho duoc pham cong ty duoc an khang', 2, datetime('now'), datetime('now')),
  (12, 1, 14, 5, 'Hệ thống đặt bàn Nhà hàng', 38000000, date('now', '-2 days'), 'Đã ký và thanh toán đợt 1', 0, 2, datetime('now'), 'he thong dat ban nha hang nha hang bien dong', 2, datetime('now'), datetime('now')),
  (13, 1, 13, 5, 'Phần mềm điểm danh Mầm non', 19500000, date('now', '-5 days'), 'Khách đã chuyển khoản 100%', 1, 1, datetime('now'), 'phan mem diem danh mam non ngo thanh thao', 1, datetime('now'), datetime('now')),
  (14, 1, 17, 5, 'Cổng thông tin dự án', 85000000, date('now', '-1 day'), 'Triển khai tuần tới', 2, 2, datetime('now'), 'cong thong tin du an xay dung dai phat', 2, datetime('now'), datetime('now')),
  (15, 1, 12, 6, 'Phần mềm chấm công nhà xưởng', 14000000, date('now', '-4 days'), 'Khách chọn giải pháp nội bộ', 0, 3, datetime('now'), 'phan mem cham cong nha xuong bui van thang', 3, datetime('now'), datetime('now'));

INSERT OR IGNORE INTO contact_notes (workspace_id, contact_id, type, content, noted_at, author_id, created_at, updated_at)
VALUES
  (1, 1, 'call', 'Đã gọi trao đổi nhu cầu ban đầu, khách cần dùng cho 20 nhân viên kinh doanh.', datetime('now', '-2 days'), 1, datetime('now'), datetime('now')),
  (1, 2, 'meeting', 'Gặp trực tiếp anh Giám đốc tại văn phòng, thống nhất phạm vi nâng cấp.', datetime('now', '-1 day'), 1, datetime('now'), datetime('now')),
  (1, 5, 'call', 'Gửi lại bản hợp đồng mẫu và lịch triển khai dự kiến.', datetime('now', '-3 hours'), 2, datetime('now'), datetime('now')),
  (1, 7, 'other', 'Khách gửi file danh sách xe và tài xế qua email.', datetime('now', '-5 hours'), 1, datetime('now'), datetime('now'));

INSERT OR IGNORE INTO deal_comments (workspace_id, deal_id, author_id, content, created_at, updated_at)
VALUES
  (1, 10, 2, 'Anh Hùng bên Hoa Sen Xanh đề nghị chia thanh toán 2 đợt 50/50.', datetime('now', '-1 day'), datetime('now')),
  (1, 10, 1, 'Đồng ý phương án 50/50 nếu ký trong tuần này.', datetime('now', '-12 hours'), datetime('now')),
  (1, 7, 2, 'Đã gửi báo giá kèm ưu đãi miễn phí cài đặt.', datetime('now', '-6 hours'), datetime('now'));

INSERT OR IGNORE INTO follow_ups (workspace_id, contact_id, owner_id, title, due_date, due_time, done_at, created_by, created_at, updated_at)
VALUES
  (1, 2, 1, 'Gọi xác nhận lịch demo với Công ty Minh Phát', date('now', '+7 hours', '-1 day'), '09:30', NULL, 1, datetime('now'), datetime('now')),
  (1, 1, 1, 'Gửi báo giá chi tiết 20 user cho anh Bảo', date('now', '+7 hours'), '14:00', NULL, 1, datetime('now'), datetime('now')),
  (1, 7, 1, 'Nhắc anh Huy chuẩn bị dữ liệu xe mẫu', date('now', '+7 hours'), '16:30', NULL, 1, datetime('now'), datetime('now')),
  (1, 10, 1, 'Hỏi lại chị Lan Anh về gói Spa', date('now', '+7 hours', '+2 days'), '10:00', NULL, 1, datetime('now'), datetime('now')),
  (1, 5, 2, 'Chốt điều khoản hợp đồng Hoa Sen Xanh', date('now', '+7 hours'), '11:00', NULL, 2, datetime('now'), datetime('now')),
  (1, 4, 3, 'Gọi lại anh Đạt báo giá thiết bị kho', date('now', '+7 hours', '-1 day'), '15:00', NULL, 3, datetime('now'), datetime('now')),
  (1, 13, 1, 'Bàn giao tài khoản admin cho trường Nắng Mai', date('now', '+7 hours', '-2 days'), '09:00', datetime('now', '-1 day'), 1, datetime('now'), datetime('now'));
