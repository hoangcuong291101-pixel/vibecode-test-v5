-- Demo data for LOCAL runs only (start.sh applies it). Not a migration: tests and deploy never run it.
-- Account demo / demo123 (PBKDF2-SHA256, 100000 iterations).
INSERT OR IGNORE INTO users (id, username, display_name, password_hash, password_salt, password_iterations, created_at)
VALUES (1, 'demo', 'Nguyễn Thu Hà', 'LN1JQSGqHxPtfv7ql5gVAzUceq3gc9B5lSmLU+80J/E=', '1mdJbcLJzn0n/tEzT5AggQ==', 100000, '2026-01-01T00:00:00.000Z');

INSERT OR IGNORE INTO cashbook_setup (user_id, created_at) VALUES (1, '2026-01-01T00:00:00.000Z');

-- Wallets (1-4 normal, 5-7 goal wallets)
INSERT OR IGNORE INTO wallets (id, user_id, name, name_key, kind, color, opening_balance, archived, sort_order, created_at, updated_at) VALUES
(1, 1, 'Tiền mặt', 'tien mat', 'cash', 'w6', 2000000, 0, 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(2, 1, 'Vietcombank', 'vietcombank', 'bank', 'w1', 15000000, 0, 2, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(3, 1, 'MoMo', 'momo', 'ewallet', 'w5', 1500000, 0, 3, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(4, 1, 'Techcombank cũ', 'techcombank cu', 'bank', 'w7', 0, 1, 4, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(5, 1, 'Quỹ khẩn cấp', 'quy khan cap', 'goal', 'w3', 0, 0, 5, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(6, 1, 'Mua xe máy', 'mua xe may', 'goal', 'w2', 0, 0, 6, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(7, 1, 'Du lịch Đà Lạt', 'du lich da lat', 'goal', 'w4', 0, 0, 7, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');

-- Categories (1-12 expense, 13-17 income)
INSERT OR IGNORE INTO categories (id, user_id, kind, name, name_key, color, icon, archived, created_at, updated_at) VALUES
(1, 1, 'expense', 'Ăn uống', 'an uong', 'c3', 'utensils', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(2, 1, 'expense', 'Đi lại', 'di lai', 'c1', 'car', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(3, 1, 'expense', 'Nhà ở', 'nha o', 'c4', 'house', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(4, 1, 'expense', 'Điện nước', 'dien nuoc', 'c6', 'zap', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(5, 1, 'expense', 'Mua sắm', 'mua sam', 'c5', 'shopping-bag', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(6, 1, 'expense', 'Sức khoẻ', 'suc khoe', 'c2', 'heart-pulse', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(7, 1, 'expense', 'Giáo dục', 'giao duc', 'c8', 'graduation-cap', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(8, 1, 'expense', 'Giải trí', 'giai tri', 'c7', 'gamepad-2', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(9, 1, 'expense', 'Hiếu hỉ', 'hieu hi', 'c9', 'gift', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(10, 1, 'expense', 'Nhập hàng', 'nhap hang', 'c10', 'package', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(11, 1, 'expense', 'Khác', 'khac', 'c10', 'circle-ellipsis', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(12, 1, 'expense', 'Cà phê', 'ca phe', 'c6', 'coffee', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(13, 1, 'income', 'Lương', 'luong', 'c2', 'wallet', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(14, 1, 'income', 'Bán hàng', 'ban hang', 'c1', 'store', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(15, 1, 'income', 'Thưởng', 'thuong', 'c6', 'gift', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(16, 1, 'income', 'Lãi tiết kiệm', 'lai tiet kiem', 'c7', 'piggy-bank', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(17, 1, 'income', 'Thu khác', 'thu khac', 'c10', 'circle-ellipsis', 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');

-- Recurring rules
INSERT OR IGNORE INTO recurring_rules (id, user_id, type, amount, wallet_id, to_wallet_id, category_id, note, frequency, start_date, end_date, next_date, paused, created_at, updated_at) VALUES
(1, 1, 'income', 18000000, 2, NULL, 13, 'Lương tháng', 'monthly', date('now', '+7 hours', '-2 months', 'start of month', '+4 days'), NULL, date('now', '+7 hours', '+1 month', 'start of month', '+4 days'), 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(2, 1, 'expense', 5000000, 2, NULL, 3, 'Tiền nhà', 'monthly', date('now', '+7 hours', '-2 months', 'start of month'), NULL, date('now', '+7 hours', '+1 month', 'start of month'), 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(3, 1, 'expense', 120000, 3, NULL, 4, 'Gói cước điện thoại', 'monthly', date('now', '+7 hours', '-1 month', 'start of month', '+14 days'), NULL, date('now', '+7 hours', '+3 days'), 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(4, 1, 'expense', 400000, 2, NULL, 7, 'Học tiếng Anh', 'weekly', date('now', '+7 hours', '-14 days'), NULL, date('now', '+7 hours', '+5 days'), 1, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');

-- Goals
INSERT OR IGNORE INTO goals (id, user_id, wallet_id, name, name_key, target_amount, target_date, color, icon, achieved_at, archived, created_at, updated_at) VALUES
(1, 1, 5, 'Quỹ khẩn cấp', 'quy khan cap', 20000000, NULL, 'w3', 'shield', NULL, 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(2, 1, 6, 'Mua xe máy', 'mua xe may', 30000000, date('now', '+7 hours', '+6 months'), 'w2', 'bike', NULL, 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(3, 1, 7, 'Du lịch Đà Lạt', 'du lich da lat', 6000000, date('now', '+7 hours', '+1 month'), 'w4', 'plane', date('now', '+7 hours', '-10 days'), 0, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');

-- Debts
INSERT OR IGNORE INTO debts (id, user_id, kind, counterparty, counterparty_key, principal, start_date, due_date, note, created_at, updated_at) VALUES
(1, 1, 'lend', 'Anh Tuấn', 'anh tuan', 5000000, date('now', '+7 hours', '-25 days'), date('now', '+7 hours', '+6 days'), 'Mượn sửa xe', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(2, 1, 'lend', 'Minh', 'minh', 1500000, date('now', '+7 hours', '-20 days'), date('now', '+7 hours', '-3 days'), 'Ứng tiền ăn trưa', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(3, 1, 'borrow', 'Chị Lan', 'chi lan', 10000000, date('now', '+7 hours', '-30 days'), date('now', '+7 hours', '+60 days'), 'Vay nhập hàng', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(4, 1, 'borrow', 'Hùng', 'hung', 2000000, date('now', '+7 hours', '-45 days'), date('now', '+7 hours', '-15 days'), 'Đã tất toán', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');

-- Transactions (3 months + current month)
INSERT OR IGNORE INTO transactions (id, user_id, type, amount, wallet_id, to_wallet_id, category_id, debt_id, recurring_id, date, note, search_text, created_at, updated_at) VALUES
-- 2 months ago
(1, 1, 'income', 18000000, 2, NULL, 13, NULL, 1, date('now', '+7 hours', '-2 months', 'start of month', '+4 days'), 'Lương tháng', 'luong thang luong', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(2, 1, 'expense', 5000000, 2, NULL, 3, NULL, 2, date('now', '+7 hours', '-2 months', 'start of month'), 'Tiền nhà', 'tien nha nha o', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(3, 1, 'expense', 2400000, 1, NULL, 1, NULL, NULL, date('now', '+7 hours', '-2 months', 'start of month', '+10 days'), 'Ăn uống cả tháng', 'an uong ca thang an uong', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(4, 1, 'expense', 850000, 3, NULL, 4, NULL, NULL, date('now', '+7 hours', '-2 months', 'start of month', '+12 days'), 'Tiền điện nước', 'tien dien nuoc dien nuoc', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
-- 1 month ago
(5, 1, 'income', 18000000, 2, NULL, 13, NULL, 1, date('now', '+7 hours', '-1 month', 'start of month', '+4 days'), 'Lương tháng', 'luong thang luong', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(6, 1, 'expense', 5000000, 2, NULL, 3, NULL, 2, date('now', '+7 hours', '-1 month', 'start of month'), 'Tiền nhà', 'tien nha nha o', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(7, 1, 'income', 3500000, 2, NULL, 14, NULL, NULL, date('now', '+7 hours', '-1 month', 'start of month', '+14 days'), 'Bán hàng cuối tuần', 'ban hang cuoi tuan ban hang', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(8, 1, 'expense', 3100000, 1, NULL, 1, NULL, NULL, date('now', '+7 hours', '-1 month', 'start of month', '+16 days'), 'Đi chợ, ăn ngoài', 'di cho an ngoai an uong', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(9, 1, 'expense', 1200000, 3, NULL, 5, NULL, NULL, date('now', '+7 hours', '-1 month', 'start of month', '+18 days'), 'Mua áo khoác', 'mua ao khoac mua sam', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(10, 1, 'transfer', 2000000, 2, 1, NULL, NULL, NULL, date('now', '+7 hours', '-1 month', 'start of month', '+20 days'), 'Rút tiền mặt', 'rut tien mat', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
-- Current month
(11, 1, 'income', 18000000, 2, NULL, 13, NULL, 1, date('now', '+7 hours', 'start of month', '+4 days'), 'Lương tháng', 'luong thang luong', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(12, 1, 'expense', 5000000, 2, NULL, 3, NULL, 2, date('now', '+7 hours', 'start of month'), 'Tiền nhà', 'tien nha nha o', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(13, 1, 'expense', 45000, 1, NULL, 1, NULL, NULL, date('now', '+7 hours'), 'Phở bò sáng', 'pho bo sang an uong', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(14, 1, 'expense', 55000, 3, NULL, 12, NULL, NULL, date('now', '+7 hours'), 'Cà phê sữa đá', 'ca phe sua da ca phe', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(15, 1, 'expense', 180000, 1, NULL, 2, NULL, NULL, date('now', '+7 hours', '-1 day'), 'Đổ xăng xe máy', 'do xang xe may di lai', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(16, 1, 'expense', 1200000, 2, NULL, 4, NULL, NULL, date('now', '+7 hours', '-2 days'), 'Tiền điện, internet', 'tien dien internet dien nuoc', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(17, 1, 'expense', 3450000, 2, NULL, 1, NULL, NULL, date('now', '+7 hours', '-3 days'), 'Liên hoan nhóm + ăn uống', 'lien hoan nhom an uong', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(18, 1, 'expense', 950000, 3, NULL, 8, NULL, NULL, date('now', '+7 hours', '-4 days'), 'Xem phim, giải trí', 'xem phim giai tri', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(19, 1, 'expense', 2600000, 2, NULL, 5, NULL, NULL, date('now', '+7 hours', '-5 days'), 'Mua sắm gia dụng', 'mua sam gia dung mua sam', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(20, 1, 'income', 4200000, 2, NULL, 14, NULL, NULL, date('now', '+7 hours', '-6 days'), 'Bán hàng online', 'ban hang online ban hang', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(21, 1, 'transfer', 1000000, 2, 3, NULL, NULL, NULL, date('now', '+7 hours', '-7 days'), 'Nạp MoMo', 'nap momo', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
-- Goal contributions
(22, 1, 'transfer', 12500000, 2, 5, NULL, NULL, NULL, date('now', '+7 hours', '-35 days'), 'Góp quỹ khẩn cấp', 'gop quy khan cap', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(23, 1, 'transfer', 9000000, 2, 6, NULL, NULL, NULL, date('now', '+7 hours', '-20 days'), 'Góp mua xe máy', 'gop mua xe may', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(24, 1, 'transfer', 6000000, 2, 7, NULL, NULL, NULL, date('now', '+7 hours', '-10 days'), 'Đủ quỹ đi Đà Lạt', 'du quy di da lat', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
-- Debt transactions
(25, 1, 'debt_out', 5000000, 2, NULL, NULL, 1, NULL, date('now', '+7 hours', '-25 days'), 'Cho vay: Anh Tuấn', 'cho vay anh tuan', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(26, 1, 'debt_in', 2000000, 1, NULL, NULL, 1, NULL, date('now', '+7 hours', '-10 days'), 'Thu nợ: Anh Tuấn', 'thu no anh tuan', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(27, 1, 'debt_out', 1500000, 1, NULL, NULL, 2, NULL, date('now', '+7 hours', '-20 days'), 'Cho vay: Minh', 'cho vay minh', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(28, 1, 'debt_in', 10000000, 2, NULL, NULL, 3, NULL, date('now', '+7 hours', '-30 days'), 'Vay: Chị Lan', 'vay chi lan', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(29, 1, 'debt_out', 4000000, 2, NULL, NULL, 3, NULL, date('now', '+7 hours', '-12 days'), 'Trả nợ: Chị Lan', 'tra no chi lan', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(30, 1, 'debt_in', 2000000, 1, NULL, NULL, 4, NULL, date('now', '+7 hours', '-45 days'), 'Vay: Hùng', 'vay hung', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(31, 1, 'debt_out', 2000000, 1, NULL, NULL, 4, NULL, date('now', '+7 hours', '-15 days'), 'Trả nợ: Hùng', 'tra no hung', '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');

-- Budgets (current month and previous month)
INSERT OR IGNORE INTO budgets (user_id, month, category_id, amount, created_at, updated_at) VALUES
(1, strftime('%Y-%m', date('now', '+7 hours')), 1, 4000000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours')), 2, 1000000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours')), 3, 5000000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours')), 4, 1500000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours')), 5, 2000000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours')), 12, 500000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours', '-1 month')), 1, 4000000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours', '-1 month')), 2, 1000000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours', '-1 month')), 3, 5000000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours', '-1 month')), 4, 1500000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours', '-1 month')), 5, 2000000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z'),
(1, strftime('%Y-%m', date('now', '+7 hours', '-1 month')), 12, 500000, '2026-01-01T00:00:00.000Z', '2026-01-01T00:00:00.000Z');
