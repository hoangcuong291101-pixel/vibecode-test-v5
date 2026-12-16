-- Demo data for LOCAL runs only. Safe to run multiple times.
PRAGMA foreign_keys = OFF;
DELETE FROM public_submissions;
DELETE FROM employees;
DELETE FROM tasks;
DELETE FROM activities;
DELETE FROM scorecard_ratings;
DELETE FROM scorecards;
DELETE FROM interview_interviewers;
DELETE FROM interviews;
DELETE FROM documents;
DELETE FROM candidate_labels;
DELETE FROM applications;
DELETE FROM candidates;
DELETE FROM job_criteria;
DELETE FROM job_members;
DELETE FROM jobs;
DELETE FROM workspace_invite_codes;
DELETE FROM email_templates;
DELETE FROM labels;
DELETE FROM pipeline_stages;
DELETE FROM default_criteria;
DELETE FROM departments;
DELETE FROM workspace_settings;
DELETE FROM workspace_members;
DELETE FROM workspaces;
DELETE FROM users WHERE username IN ('demo', 'tuyendung', 'phongvan', 'kythuat');
PRAGMA foreign_keys = ON;

INSERT INTO users (id, username, display_name, password_hash, password_salt, password_iterations, created_at) VALUES (1, 'demo', 'Phạm Minh Châu', 'LN1JQSGqHxPtfv7ql5gVAzUceq3gc9B5lSmLU+80J/E=', '1mdJbcLJzn0n/tEzT5AggQ==', 100000, '2026-10-16T09:00:00.000Z');
INSERT INTO users (id, username, display_name, password_hash, password_salt, password_iterations, created_at) VALUES (2, 'tuyendung', 'Nguyễn Thị Lan', 'LN1JQSGqHxPtfv7ql5gVAzUceq3gc9B5lSmLU+80J/E=', '1mdJbcLJzn0n/tEzT5AggQ==', 100000, '2026-10-16T09:00:00.000Z');
INSERT INTO users (id, username, display_name, password_hash, password_salt, password_iterations, created_at) VALUES (3, 'phongvan', 'Lê Anh Tuấn', 'LN1JQSGqHxPtfv7ql5gVAzUceq3gc9B5lSmLU+80J/E=', '1mdJbcLJzn0n/tEzT5AggQ==', 100000, '2026-10-16T09:00:00.000Z');
INSERT INTO users (id, username, display_name, password_hash, password_salt, password_iterations, created_at) VALUES (4, 'kythuat', 'Đỗ Thu Trang', 'LN1JQSGqHxPtfv7ql5gVAzUceq3gc9B5lSmLU+80J/E=', '1mdJbcLJzn0n/tEzT5AggQ==', 100000, '2026-10-16T09:00:00.000Z');
INSERT INTO workspaces (id, name, color, created_by, created_at, updated_at) VALUES (1, 'Công ty TNHH Hoa Sen', 'blue', 1, '2026-10-16T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO workspaces (id, name, color, created_by, created_at, updated_at) VALUES (2, 'Cửa hàng Mộc Lan', 'teal', 2, '2026-10-31T09:00:00.000Z', '2026-12-13T09:00:00.000Z');
INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (1, 1, 'owner', '2026-10-16T09:00:00.000Z');
INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (1, 2, 'recruiter', '2026-10-18T09:00:00.000Z');
INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (1, 3, 'interviewer', '2026-10-21T09:00:00.000Z');
INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (1, 4, 'interviewer', '2026-10-26T09:00:00.000Z');
INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (2, 2, 'owner', '2026-10-31T09:00:00.000Z');
INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (2, 1, 'interviewer', '2026-11-05T09:00:00.000Z');
INSERT INTO workspace_settings (workspace_id, contact_email, careers_slug, careers_enabled, careers_intro, ip_salt) VALUES (1, 'tuyendung@hoasen.vn', 'hoa-sen', 1, 'Cùng Hoa Sen xây dựng môi trường làm việc minh bạch, năng động và gắn kết.', 'hoa-sen-salt-2026');
INSERT INTO workspace_settings (workspace_id, contact_email, careers_slug, careers_enabled, careers_intro, ip_salt) VALUES (2, 'moclan@example.vn', 'moc-lan', 1, 'Tuyển dụng nhân sự bán lẻ và vận hành cửa hàng Mộc Lan.', 'moc-lan-salt-2026');
INSERT INTO workspace_invite_codes (id, workspace_id, code, role, created_by, expires_at, created_at) VALUES (1, 1, 'K7M2-QX9A', 'recruiter', 1, '2026-12-22T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO departments (id, workspace_id, name, color, created_at) VALUES (1, 1, 'Kinh doanh', 'blue', '2026-10-16T09:00:00.000Z');
INSERT INTO departments (id, workspace_id, name, color, created_at) VALUES (2, 1, 'Marketing', 'purple', '2026-10-16T09:00:00.000Z');
INSERT INTO departments (id, workspace_id, name, color, created_at) VALUES (3, 1, 'Kỹ thuật', 'teal', '2026-10-16T09:00:00.000Z');
INSERT INTO departments (id, workspace_id, name, color, created_at) VALUES (4, 1, 'Kế toán', 'green', '2026-10-16T09:00:00.000Z');
INSERT INTO departments (id, workspace_id, name, color, created_at) VALUES (5, 1, 'Chăm sóc khách hàng', 'orange', '2026-10-16T09:00:00.000Z');
INSERT INTO departments (id, workspace_id, name, color, created_at) VALUES (6, 1, 'Hành chính nhân sự', 'yellow', '2026-10-16T09:00:00.000Z');
INSERT INTO departments (id, workspace_id, name, color, created_at) VALUES (7, 2, 'Bán hàng', 'teal', '2026-10-16T09:00:00.000Z');
INSERT INTO default_criteria (workspace_id, label, position) VALUES (1, 'Chuyên môn', 0);
INSERT INTO default_criteria (workspace_id, label, position) VALUES (1, 'Kỹ năng giao tiếp', 1);
INSERT INTO default_criteria (workspace_id, label, position) VALUES (1, 'Thái độ và động lực', 2);
INSERT INTO default_criteria (workspace_id, label, position) VALUES (1, 'Phù hợp văn hoá', 3);
INSERT INTO default_criteria (workspace_id, label, position) VALUES (2, 'Chuyên môn', 0);
INSERT INTO default_criteria (workspace_id, label, position) VALUES (2, 'Kỹ năng giao tiếp', 1);
INSERT INTO default_criteria (workspace_id, label, position) VALUES (2, 'Thái độ và động lực', 2);
INSERT INTO default_criteria (workspace_id, label, position) VALUES (2, 'Phù hợp văn hoá', 3);
INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (1, 'applied', 'Ứng tuyển', 0, 'open');
INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (1, 'screening', 'Sàng lọc', 1, 'open');
INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (1, 'interview', 'Phỏng vấn', 2, 'open');
INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (1, 'offer', 'Đề nghị', 3, 'open');
INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (1, 'hired', 'Nhận việc', 4, 'won');
INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (2, 'applied', 'Ứng tuyển', 0, 'open');
INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (2, 'screening', 'Sàng lọc', 1, 'open');
INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (2, 'interview', 'Phỏng vấn', 2, 'open');
INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (2, 'offer', 'Đề nghị', 3, 'open');
INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (2, 'hired', 'Nhận việc', 4, 'won');
INSERT INTO labels (id, workspace_id, name, name_key, color, created_at, updated_at) VALUES (1, 1, 'Ưu tiên', 'uu tien', 'red', '2026-10-21T09:00:00.000Z', '2026-10-21T09:00:00.000Z');
INSERT INTO labels (id, workspace_id, name, name_key, color, created_at, updated_at) VALUES (2, 1, 'Có kinh nghiệm ngành', 'co kinh nghiem nganh', 'blue', '2026-10-21T09:00:00.000Z', '2026-10-21T09:00:00.000Z');
INSERT INTO labels (id, workspace_id, name, name_key, color, created_at, updated_at) VALUES (3, 1, 'Cần tiếng Anh', 'can tieng anh', 'purple', '2026-10-21T09:00:00.000Z', '2026-10-21T09:00:00.000Z');
INSERT INTO email_templates (id, workspace_id, name, subject, body, position, created_at, updated_at) VALUES (1, 1, 'Xác nhận đã nhận hồ sơ', 'Xác nhận đã nhận hồ sơ ứng tuyển vị trí {vi_tri}', 'Chào {ten_ung_vien},

Cảm ơn bạn đã ứng tuyển vị trí {vi_tri} tại {ten_cong_ty}. Bộ phận nhân sự đã nhận được hồ sơ của bạn và sẽ phản hồi trong vòng 3–5 ngày làm việc.

Trân trọng,
{nguoi_gui}', 0, '2026-10-21T09:00:00.000Z', '2026-10-21T09:00:00.000Z');
INSERT INTO email_templates (id, workspace_id, name, subject, body, position, created_at, updated_at) VALUES (2, 1, 'Mời phỏng vấn', 'Mời phỏng vấn vị trí {vi_tri} tại {ten_cong_ty}', 'Chào {ten_ung_vien},

{ten_cong_ty} trân trọng mời bạn tham gia buổi phỏng vấn cho vị trí {vi_tri}.
- Thời gian: {thoi_gian_phong_van}
- Hình thức: {hinh_thuc_phong_van}
- Địa điểm / Liên kết: {dia_diem_phong_van}

Vui lòng phản hồi email này để xác nhận tham dự.

Trân trọng,
{nguoi_gui}', 1, '2026-10-21T09:00:00.000Z', '2026-10-21T09:00:00.000Z');
INSERT INTO email_templates (id, workspace_id, name, subject, body, position, created_at, updated_at) VALUES (3, 1, 'Đề nghị nhận việc', 'Thư mời nhận việc vị trí {vi_tri} tại {ten_cong_ty}', 'Chào {ten_ung_vien},

Chúc mừng bạn đã vượt qua các vòng phỏng vấn! {ten_cong_ty} trân trọng gửi đến bạn thư mời nhận việc cho vị trí {vi_tri}.

Vui lòng liên hệ lại nếu bạn có bất kỳ câu hỏi nào.

Trân trọng,
{nguoi_gui}', 2, '2026-10-21T09:00:00.000Z', '2026-10-21T09:00:00.000Z');
INSERT INTO email_templates (id, workspace_id, name, subject, body, position, created_at, updated_at) VALUES (4, 1, 'Từ chối sau sàng lọc', 'Phản hồi hồ sơ ứng tuyển vị trí {vi_tri}', 'Chào {ten_ung_vien},

Cảm ơn bạn đã quan tâm đến vị trí {vi_tri} tại {ten_cong_ty}. Sau khi xem xét kỹ hồ sơ, chúng tôi nhận thấy kinh nghiệm hiện tại chưa hoàn toàn phù hợp với yêu cầu đợt này.

Chúc bạn sớm tìm được cơ hội phù hợp.

Trân trọng,
{nguoi_gui}', 3, '2026-10-21T09:00:00.000Z', '2026-10-21T09:00:00.000Z');
INSERT INTO email_templates (id, workspace_id, name, subject, body, position, created_at, updated_at) VALUES (5, 1, 'Từ chối sau phỏng vấn', 'Kết quả phỏng vấn vị trí {vi_tri} tại {ten_cong_ty}', 'Chào {ten_ung_vien},

Cảm ơn bạn đã dành thời gian tham gia phỏng vấn vị trí {vi_tri}. Tuy nhiên, chúng tôi quyết định lựa chọn ứng viên phù hợp hơn cho giai đoạn hiện tại.

Rất mong có dịp hợp tác trong tương lai.

Trân trọng,
{nguoi_gui}', 4, '2026-10-21T09:00:00.000Z', '2026-10-21T09:00:00.000Z');
INSERT INTO jobs (id, workspace_id, title, department_id, location, employment_type, headcount, salary_min, salary_max, salary_visible, description, requirements, benefits, deadline, owner_id, status, published_at, closed_at, created_at, updated_at) VALUES (1, 1, 'Nhân viên kinh doanh', 1, 'Hà Nội', 'full_time', 2, 10000000, 15000000, 1, 'Phát triển khách hàng doanh nghiệp, tư vấn giải pháp và chăm sóc hợp đồng.', 'Kinh nghiệm bán hàng B2B từ 1 năm, giao tiếp tự tin.', 'Lương cứng + hoa hồng hấp dẫn, bảo hiểm đầy đủ.', '2027-01-05', 2, 'open', '2026-11-15T09:00:00.000Z', NULL, '2026-10-26T09:00:00.000Z', '2026-12-13T09:00:00.000Z');
INSERT INTO jobs (id, workspace_id, title, department_id, location, employment_type, headcount, salary_min, salary_max, salary_visible, description, requirements, benefits, deadline, owner_id, status, published_at, closed_at, created_at, updated_at) VALUES (2, 1, 'Kế toán tổng hợp', 4, 'Hà Nội', 'full_time', 1, 12000000, 16000000, 1, 'Hạch toán nghiệp vụ phát sinh, lập báo cáo thuế và báo cáo tài chính định kỳ.', 'Tốt nghiệp chuyên ngành Kế toán, thành thạo phần mềm MISA.', 'Thưởng tháng 13, nghỉ phép 12 ngày/năm.', '2026-12-30', 2, 'open', '2026-11-20T09:00:00.000Z', NULL, '2026-10-26T09:00:00.000Z', '2026-12-13T09:00:00.000Z');
INSERT INTO jobs (id, workspace_id, title, department_id, location, employment_type, headcount, salary_min, salary_max, salary_visible, description, requirements, benefits, deadline, owner_id, status, published_at, closed_at, created_at, updated_at) VALUES (3, 1, 'Lập trình viên Frontend', 3, 'TP. Hồ Chí Minh', 'full_time', 1, 18000000, 28000000, 1, 'Phát triển giao diện web bằng React, TypeScript và tối ưu trải nghiệm người dùng.', 'Có từ 2 năm kinh nghiệm React/TypeScript, am hiểu Tailwind CSS.', 'Làm việc linh hoạt, cấp MacBook, review lương 2 lần/năm.', '2027-01-14', 2, 'open', '2026-11-25T09:00:00.000Z', NULL, '2026-10-26T09:00:00.000Z', '2026-12-13T09:00:00.000Z');
INSERT INTO jobs (id, workspace_id, title, department_id, location, employment_type, headcount, salary_min, salary_max, salary_visible, description, requirements, benefits, deadline, owner_id, status, published_at, closed_at, created_at, updated_at) VALUES (4, 1, 'Nhân viên chăm sóc khách hàng', 5, 'Đà Nẵng', 'part_time', 3, NULL, NULL, 0, 'Tiếp nhận và giải đáp thắc mắc khách hàng qua điện thoại và chat.', 'Giọng nói dễ nghe, kiên nhẫn, có thể làm ca.', 'Phụ cấp ăn trưa, đào tạo bài bản.', '2026-12-25', 2, 'paused', '2026-11-27T09:00:00.000Z', NULL, '2026-10-26T09:00:00.000Z', '2026-12-13T09:00:00.000Z');
INSERT INTO jobs (id, workspace_id, title, department_id, location, employment_type, headcount, salary_min, salary_max, salary_visible, description, requirements, benefits, deadline, owner_id, status, published_at, closed_at, created_at, updated_at) VALUES (5, 1, 'Chuyên viên Marketing', 2, 'Hà Nội', 'full_time', 1, 14000000, 20000000, 1, 'Lên kế hoạch nội dung, chạy chiến dịch quảng cáo số và đo lường hiệu quả.', 'Kinh nghiệm Digital Marketing 1–2 năm.', 'Ngân sách đào tạo hàng năm.', '2027-01-24', 2, 'draft', NULL, NULL, '2026-10-26T09:00:00.000Z', '2026-12-13T09:00:00.000Z');
INSERT INTO jobs (id, workspace_id, title, department_id, location, employment_type, headcount, salary_min, salary_max, salary_visible, description, requirements, benefits, deadline, owner_id, status, published_at, closed_at, created_at, updated_at) VALUES (6, 1, 'Thực tập sinh nhân sự', 6, 'Hà Nội', 'intern', 2, 4000000, 6000000, 1, 'Hỗ trợ đăng tin, sàng lọc hồ sơ và sắp xếp lịch phỏng vấn.', 'Sinh viên năm cuối ngành Quản trị nhân lực.', 'Trợ cấp thực tập, cơ hội lên chính thức.', '2026-12-10', 2, 'closed', '2026-10-26T09:00:00.000Z', '2026-12-12T09:00:00.000Z', '2026-10-26T09:00:00.000Z', '2026-12-13T09:00:00.000Z');
INSERT INTO job_members (job_id, user_id) VALUES (1, 3);
INSERT INTO job_members (job_id, user_id) VALUES (3, 4);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (1, 1, 'Chuyên môn', 0);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (2, 1, 'Kỹ năng giao tiếp', 1);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (3, 1, 'Thái độ và động lực', 2);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (4, 1, 'Phù hợp văn hoá', 3);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (5, 2, 'Chuyên môn', 0);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (6, 2, 'Kỹ năng giao tiếp', 1);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (7, 2, 'Thái độ và động lực', 2);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (8, 2, 'Phù hợp văn hoá', 3);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (9, 3, 'Chuyên môn', 0);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (10, 3, 'Kỹ năng giao tiếp', 1);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (11, 3, 'Thái độ và động lực', 2);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (12, 3, 'Phù hợp văn hoá', 3);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (13, 4, 'Chuyên môn', 0);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (14, 4, 'Kỹ năng giao tiếp', 1);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (15, 4, 'Thái độ và động lực', 2);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (16, 4, 'Phù hợp văn hoá', 3);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (17, 5, 'Chuyên môn', 0);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (18, 5, 'Kỹ năng giao tiếp', 1);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (19, 5, 'Thái độ và động lực', 2);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (20, 5, 'Phù hợp văn hoá', 3);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (21, 6, 'Chuyên môn', 0);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (22, 6, 'Kỹ năng giao tiếp', 1);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (23, 6, 'Thái độ và động lực', 2);
INSERT INTO job_criteria (id, job_id, label, position) VALUES (24, 6, 'Phù hợp văn hoá', 3);
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (1, 1, 'Trần Thu Hà', 'tranthuha@gmail.com', '0912345678', 'Hà Nội', 'Nhân viên kinh doanh', 'facebook', '2026-12-13T09:00:00.000Z', 2, '2026-12-13T09:00:00.000Z', '2026-12-13T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (2, 1, 'Phạm Quốc Huy', 'phamquochuy@gmail.com', '0987654321', 'Hà Nội', 'Chuyên viên bán hàng', 'topcv', '2026-12-14T09:00:00.000Z', 2, '2026-12-14T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (3, 1, 'Lê Thu Hà', 'lethuha@gmail.com', '0905112233', 'TP. Hồ Chí Minh', 'Frontend Developer', 'linkedin', '2026-12-11T09:00:00.000Z', 2, '2026-12-11T09:00:00.000Z', '2026-12-11T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (4, 1, 'Hoàng Đức Minh', 'hoangducminh@gmail.com', '0938445566', 'Hà Nội', 'Kế toán viên', 'vietnamworks', '2026-12-09T09:00:00.000Z', 2, '2026-12-09T09:00:00.000Z', '2026-12-09T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (5, 1, 'Đặng Mỹ Linh', 'dangmylinh@gmail.com', '0977889900', 'TP. Hồ Chí Minh', 'React Developer', 'careers_page', '2026-12-07T09:00:00.000Z', 2, '2026-12-07T09:00:00.000Z', '2026-12-07T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (6, 1, 'Bùi Gia Bảo', 'buigiabao@gmail.com', '0918223344', 'Hà Nội', 'Tư vấn bán hàng', 'referral', '2026-12-05T09:00:00.000Z', 2, '2026-12-05T09:00:00.000Z', '2026-12-05T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (7, 1, 'Võ Thanh Tâm', 'vothanhtam@gmail.com', '0966554433', 'Đà Nẵng', 'Chăm sóc khách hàng', 'facebook', '2026-12-03T09:00:00.000Z', 2, '2026-12-03T09:00:00.000Z', '2026-12-03T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (8, 1, 'Ngô Bảo Ngọc', 'ngobaongoc@gmail.com', '0944332211', 'Hà Nội', 'Kế toán nội bộ', 'topcv', '2026-12-01T09:00:00.000Z', 2, '2026-12-01T09:00:00.000Z', '2026-12-01T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (9, 1, 'Trịnh Văn Khoa', 'trinhvankhoa@gmail.com', '0933221100', 'TP. Hồ Chí Minh', 'UI Engineer', 'linkedin', '2026-11-29T09:00:00.000Z', 2, '2026-11-29T09:00:00.000Z', '2026-11-29T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (10, 1, 'Đinh Thảo Vy', 'dinhthaovy@gmail.com', '0922110099', 'Hà Nội', 'Nhân viên kinh doanh', 'careers_page', '2026-11-27T09:00:00.000Z', 2, '2026-11-27T09:00:00.000Z', '2026-11-27T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (11, 1, 'Vũ Hoàng Nam', 'vuhoangnam@gmail.com', '0911009988', 'Hà Nội', 'Chuyên viên kinh doanh', 'referral', '2026-11-20T09:00:00.000Z', 2, '2026-11-20T09:00:00.000Z', '2026-11-20T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (12, 1, 'Nguyễn Minh Khôi', 'nguyenminhkhoi@gmail.com', '0988776655', 'TP. Hồ Chí Minh', 'Frontend Engineer', 'topcv', '2026-12-12T09:00:00.000Z', 2, '2026-12-12T09:00:00.000Z', '2026-12-12T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (13, 1, 'Phan Ngọc Anh', 'phanngocanh@gmail.com', '0977665544', 'Hà Nội', 'Kế toán thuế', 'vietnamworks', '2026-12-10T09:00:00.000Z', 2, '2026-12-10T09:00:00.000Z', '2026-12-10T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (14, 1, 'Lý Gia Hân', 'lygiahan@gmail.com', '0966443322', 'Hà Nội', 'Nhân viên tư vấn', 'facebook', '2026-12-08T09:00:00.000Z', 2, '2026-12-08T09:00:00.000Z', '2026-12-08T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (15, 1, 'Trương Quốc Đạt', 'truongquocdat@gmail.com', '0955332211', 'Đà Nẵng', 'Hỗ trợ khách hàng', 'other', '2026-12-06T09:00:00.000Z', 2, '2026-12-06T09:00:00.000Z', '2026-12-06T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (16, 1, 'Dương Khánh Linh', 'duongkhanhlinh@gmail.com', '0944221100', 'Hà Nội', 'Thực tập sinh HR', 'careers_page', '2026-11-10T09:00:00.000Z', 2, '2026-11-10T09:00:00.000Z', '2026-11-10T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (17, 1, 'Huỳnh Tấn Phát', 'huynhtanphat@gmail.com', '0933110099', 'TP. Hồ Chí Minh', 'Web Developer', 'linkedin', '2026-12-04T09:00:00.000Z', 2, '2026-12-04T09:00:00.000Z', '2026-12-04T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (18, 1, 'Mai Phương Thảo', 'maiphuongthao@gmail.com', '0922009988', 'Hà Nội', 'Kế toán tổng hợp', 'topcv', '2026-11-30T09:00:00.000Z', 2, '2026-11-30T09:00:00.000Z', '2026-11-30T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (19, 1, 'Tô Văn Hùng', 'tovanhung@gmail.com', '0919887766', 'Hà Nội', 'Sales Executive', 'vietnamworks', '2026-11-25T09:00:00.000Z', 2, '2026-11-25T09:00:00.000Z', '2026-11-25T09:00:00.000Z');
INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (20, 1, 'Châu Bảo Trâm', 'chaubaotram@gmail.com', '0908776655', 'TP. Hồ Chí Minh', 'Frontend Dev', 'referral', '2026-11-17T09:00:00.000Z', 2, '2026-11-17T09:00:00.000Z', '2026-11-17T09:00:00.000Z');
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (1, 1, 'candidate', 1, 'CV-UngVien-1.pdf', 'CV-UngVien-1.pdf', 'application/pdf', 12480, 'seed/sample-cv-1.pdf', 2, '2026-12-14T09:00:00.000Z');
UPDATE candidates SET primary_file_id = 1 WHERE id = 1;
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (2, 1, 'candidate', 2, 'CV-UngVien-2.pdf', 'CV-UngVien-2.pdf', 'application/pdf', 12480, 'seed/sample-cv-2.pdf', 2, '2026-12-13T09:00:00.000Z');
UPDATE candidates SET primary_file_id = 2 WHERE id = 2;
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (3, 1, 'candidate', 3, 'CV-UngVien-3.pdf', 'CV-UngVien-3.pdf', 'application/pdf', 12480, 'seed/sample-cv-3.pdf', 2, '2026-12-12T09:00:00.000Z');
UPDATE candidates SET primary_file_id = 3 WHERE id = 3;
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (4, 1, 'candidate', 4, 'CV-UngVien-4.pdf', 'CV-UngVien-4.pdf', 'application/pdf', 12480, 'seed/sample-cv-4.pdf', 2, '2026-12-11T09:00:00.000Z');
UPDATE candidates SET primary_file_id = 4 WHERE id = 4;
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (5, 1, 'candidate', 5, 'CV-UngVien-5.pdf', 'CV-UngVien-5.pdf', 'application/pdf', 12480, 'seed/sample-cv-5.pdf', 2, '2026-12-10T09:00:00.000Z');
UPDATE candidates SET primary_file_id = 5 WHERE id = 5;
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (6, 1, 'candidate', 6, 'CV-UngVien-6.pdf', 'CV-UngVien-6.pdf', 'application/pdf', 12480, 'seed/sample-cv-6.pdf', 2, '2026-12-09T09:00:00.000Z');
UPDATE candidates SET primary_file_id = 6 WHERE id = 6;
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (7, 1, 'candidate', 7, 'CV-UngVien-7.pdf', 'CV-UngVien-7.pdf', 'application/pdf', 12480, 'seed/sample-cv-7.pdf', 2, '2026-12-08T09:00:00.000Z');
UPDATE candidates SET primary_file_id = 7 WHERE id = 7;
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (8, 1, 'candidate', 8, 'CV-UngVien-8.docx', 'CV-UngVien-8.docx', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 12480, 'seed/sample-cv-8.docx', 2, '2026-12-07T09:00:00.000Z');
UPDATE candidates SET primary_file_id = 8 WHERE id = 8;
INSERT INTO candidate_labels (candidate_id, label_id) VALUES (1, 1), (1, 2), (3, 1), (3, 3), (5, 2), (11, 2);
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (1, 1, 1, 1, 'applied', 0, 'active', NULL, NULL, NULL, NULL, '2026-12-13T09:00:00.000Z', NULL, NULL, '2026-12-13T09:00:00.000Z', '2026-12-13T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (2, 1, 2, 1, 'applied', 1, 'active', NULL, NULL, NULL, NULL, '2026-12-14T09:00:00.000Z', NULL, NULL, '2026-12-14T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (3, 1, 12, 3, 'applied', 2, 'active', NULL, NULL, NULL, NULL, '2026-12-12T09:00:00.000Z', NULL, '2026-12-12T09:00:00.000Z', '2026-12-12T09:00:00.000Z', '2026-12-12T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (4, 1, 13, 2, 'applied', 3, 'active', NULL, NULL, NULL, NULL, '2026-12-10T09:00:00.000Z', NULL, '2026-12-11T09:00:00.000Z', '2026-12-10T09:00:00.000Z', '2026-12-10T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (5, 1, 14, 1, 'applied', 4, 'active', NULL, NULL, NULL, NULL, '2026-12-08T09:00:00.000Z', NULL, '2026-12-10T09:00:00.000Z', '2026-12-08T09:00:00.000Z', '2026-12-08T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (6, 1, 15, 4, 'applied', 5, 'active', NULL, NULL, NULL, NULL, '2026-12-06T09:00:00.000Z', NULL, '2026-12-09T09:00:00.000Z', '2026-12-06T09:00:00.000Z', '2026-12-06T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (7, 1, 3, 3, 'screening', 0, 'active', NULL, NULL, NULL, NULL, '2026-12-11T09:00:00.000Z', NULL, '2026-12-12T09:00:00.000Z', '2026-12-11T09:00:00.000Z', '2026-12-11T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (8, 1, 4, 2, 'screening', 1, 'active', NULL, NULL, NULL, NULL, '2026-12-09T09:00:00.000Z', NULL, '2026-12-11T09:00:00.000Z', '2026-12-09T09:00:00.000Z', '2026-12-09T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (9, 1, 6, 1, 'screening', 2, 'active', NULL, NULL, NULL, NULL, '2026-12-05T09:00:00.000Z', NULL, '2026-12-10T09:00:00.000Z', '2026-12-05T09:00:00.000Z', '2026-12-05T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (10, 1, 7, 4, 'screening', 3, 'active', NULL, NULL, NULL, NULL, '2026-12-03T09:00:00.000Z', NULL, '2026-12-09T09:00:00.000Z', '2026-12-03T09:00:00.000Z', '2026-12-03T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (11, 1, 17, 3, 'screening', 4, 'active', NULL, NULL, NULL, NULL, '2026-12-04T09:00:00.000Z', NULL, '2026-12-08T09:00:00.000Z', '2026-12-04T09:00:00.000Z', '2026-12-04T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (12, 1, 5, 3, 'interview', 0, 'active', NULL, NULL, NULL, NULL, '2026-12-07T09:00:00.000Z', NULL, '2026-12-11T09:00:00.000Z', '2026-12-07T09:00:00.000Z', '2026-12-07T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (13, 1, 8, 2, 'interview', 1, 'active', NULL, NULL, NULL, NULL, '2026-12-01T09:00:00.000Z', NULL, '2026-12-10T09:00:00.000Z', '2026-12-01T09:00:00.000Z', '2026-12-01T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (14, 1, 9, 3, 'interview', 2, 'active', NULL, NULL, NULL, NULL, '2026-11-29T09:00:00.000Z', NULL, '2026-12-09T09:00:00.000Z', '2026-11-29T09:00:00.000Z', '2026-11-29T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (15, 1, 10, 1, 'interview', 3, 'active', NULL, NULL, NULL, NULL, '2026-11-27T09:00:00.000Z', NULL, '2026-12-08T09:00:00.000Z', '2026-11-27T09:00:00.000Z', '2026-11-27T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (16, 1, 18, 2, 'offer', 0, 'active', NULL, NULL, NULL, NULL, '2026-11-30T09:00:00.000Z', NULL, '2026-12-10T09:00:00.000Z', '2026-11-30T09:00:00.000Z', '2026-11-30T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (17, 1, 20, 3, 'offer', 1, 'active', NULL, NULL, NULL, NULL, '2026-11-17T09:00:00.000Z', NULL, '2026-12-09T09:00:00.000Z', '2026-11-17T09:00:00.000Z', '2026-11-17T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (18, 1, 11, 1, 'hired', 0, 'active', NULL, NULL, '2026-12-05T09:00:00.000Z', '2026-12-05T09:00:00.000Z', '2026-11-20T09:00:00.000Z', 1, '2026-12-03T09:00:00.000Z', '2026-11-20T09:00:00.000Z', '2026-11-20T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (19, 1, 16, 6, 'screening', 0, 'rejected', '2026-11-25T09:00:00.000Z', 'Chưa đủ kinh nghiệm', NULL, NULL, '2026-11-10T09:00:00.000Z', NULL, '2026-11-20T09:00:00.000Z', '2026-11-10T09:00:00.000Z', '2026-11-10T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (20, 1, 19, 1, 'interview', 0, 'rejected', '2026-12-03T09:00:00.000Z', 'Không đạt phỏng vấn', NULL, NULL, '2026-11-25T09:00:00.000Z', NULL, '2026-11-30T09:00:00.000Z', '2026-11-25T09:00:00.000Z', '2026-11-25T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (21, 1, 3, 1, 'applied', 0, 'rejected', '2026-12-07T09:00:00.000Z', 'Ứng viên rút hồ sơ', NULL, NULL, '2026-12-04T09:00:00.000Z', NULL, '2026-12-05T09:00:00.000Z', '2026-12-04T09:00:00.000Z', '2026-12-04T09:00:00.000Z');
INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (22, 1, 10, 2, 'screening', 0, 'rejected', '2026-12-08T09:00:00.000Z', 'Mức lương không phù hợp', NULL, NULL, '2026-12-02T09:00:00.000Z', NULL, '2026-12-06T09:00:00.000Z', '2026-12-02T09:00:00.000Z', '2026-12-02T09:00:00.000Z');
INSERT INTO interviews (id, workspace_id, application_id, title, scheduled_at, duration_minutes, format, location_or_link, status, created_by, created_at, updated_at) VALUES (1, 1, 15, 'Phỏng vấn vòng 1', '2026-12-15T02:00:00.000Z', 60, 'in_person', 'Phòng họp A, Tầng 4', 'scheduled', 2, '2026-11-30T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO interviews (id, workspace_id, application_id, title, scheduled_at, duration_minutes, format, location_or_link, status, created_by, created_at, updated_at) VALUES (2, 1, 12, 'Phỏng vấn kỹ thuật', '2026-12-17T07:00:00.000Z', 60, 'video', 'https://meet.google.com/hoa-sen-fe', 'scheduled', 2, '2026-11-30T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO interviews (id, workspace_id, application_id, title, scheduled_at, duration_minutes, format, location_or_link, status, created_by, created_at, updated_at) VALUES (3, 1, 13, 'Phỏng vấn chuyên môn', '2026-12-12T03:00:00.000Z', 60, 'in_person', 'Phòng họp B', 'scheduled', 2, '2026-11-30T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO interviews (id, workspace_id, application_id, title, scheduled_at, duration_minutes, format, location_or_link, status, created_by, created_at, updated_at) VALUES (4, 1, 14, 'Phỏng vấn vòng 1', '2026-12-10T08:00:00.000Z', 45, 'video', 'https://meet.google.com/hoa-sen-ui', 'scheduled', 2, '2026-11-30T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO interviews (id, workspace_id, application_id, title, scheduled_at, duration_minutes, format, location_or_link, status, created_by, created_at, updated_at) VALUES (5, 1, 20, 'Phỏng vấn vòng 1', '2026-12-01T02:30:00.000Z', 60, 'in_person', 'Phòng họp A', 'scheduled', 2, '2026-11-30T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO interviews (id, workspace_id, application_id, title, scheduled_at, duration_minutes, format, location_or_link, status, created_by, created_at, updated_at) VALUES (6, 1, 15, 'Trao đổi nhanh qua điện thoại', '2026-12-14T04:00:00.000Z', 30, 'phone', '0922110099', 'cancelled', 2, '2026-11-30T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO interview_interviewers (interview_id, user_id) VALUES (1, 3), (1, 2), (2, 4), (3, 2), (3, 3), (4, 4), (5, 3), (6, 2);
INSERT INTO scorecards (id, workspace_id, interview_id, interviewer_id, recommendation, overall_comment, submitted_at, updated_at) VALUES (1, 1, 3, 2, 'pass', 'Nắm chắc nghiệp vụ kế toán thuế, giao tiếp rõ ràng.', '2026-12-13T09:00:00.000Z', '2026-12-13T09:00:00.000Z');
INSERT INTO scorecards (id, workspace_id, interview_id, interviewer_id, recommendation, overall_comment, submitted_at, updated_at) VALUES (2, 1, 4, 4, 'pass', 'Tư duy UI tốt, phản biện kỹ thuật ổn.', '2026-12-11T09:00:00.000Z', '2026-12-11T09:00:00.000Z');
INSERT INTO scorecards (id, workspace_id, interview_id, interviewer_id, recommendation, overall_comment, submitted_at, updated_at) VALUES (3, 1, 5, 3, 'fail', 'Chưa đáp ứng được yêu cầu doanh số B2B.', '2026-12-02T09:00:00.000Z', '2026-12-02T09:00:00.000Z');
INSERT INTO scorecard_ratings (scorecard_id, criterion_id, score, comment) VALUES (1, 5, 4, NULL), (1, 6, 4, NULL), (1, 7, 5, NULL), (1, 8, 4, NULL);
INSERT INTO scorecard_ratings (scorecard_id, criterion_id, score, comment) VALUES (2, 9, 4, NULL), (2, 10, 4, NULL), (2, 11, 5, NULL), (2, 12, 4, NULL);
INSERT INTO scorecard_ratings (scorecard_id, criterion_id, score, comment) VALUES (3, 1, 2, NULL), (3, 2, 2, NULL), (3, 3, 2, NULL), (3, 4, 2, NULL);
INSERT INTO tasks (id, workspace_id, title, candidate_id, interview_id, kind, assignee_id, due_date, done, done_at, created_by, created_at, updated_at) VALUES (1, 1, 'Chấm phiếu: Ngô Bảo Ngọc', 8, 3, 'scorecard', 3, '2026-12-14', 0, NULL, 2, '2026-12-09T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO tasks (id, workspace_id, title, candidate_id, interview_id, kind, assignee_id, due_date, done, done_at, created_by, created_at, updated_at) VALUES (2, 1, 'Chấm phiếu: Đinh Thảo Vy', 10, 1, 'scorecard', 3, '2026-12-15', 0, NULL, 2, '2026-12-09T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO tasks (id, workspace_id, title, candidate_id, interview_id, kind, assignee_id, due_date, done, done_at, created_by, created_at, updated_at) VALUES (3, 1, 'Gọi xác nhận lịch phỏng vấn Đặng Mỹ Linh', 5, NULL, 'manual', 2, '2026-12-16', 0, NULL, 2, '2026-12-09T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO tasks (id, workspace_id, title, candidate_id, interview_id, kind, assignee_id, due_date, done, done_at, created_by, created_at, updated_at) VALUES (4, 1, 'Chuẩn bị thư mời nhận việc cho Mai Phương Thảo', 18, NULL, 'manual', 2, '2026-12-17', 0, NULL, 2, '2026-12-09T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO tasks (id, workspace_id, title, candidate_id, interview_id, kind, assignee_id, due_date, done, done_at, created_by, created_at, updated_at) VALUES (5, 1, 'Kiểm tra tham chiếu ứng viên Châu Bảo Trâm', 20, NULL, 'manual', 1, '2026-12-18', 0, NULL, 2, '2026-12-09T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO tasks (id, workspace_id, title, candidate_id, interview_id, kind, assignee_id, due_date, done, done_at, created_by, created_at, updated_at) VALUES (6, 1, 'Hoàn tất thủ tục nhận việc Vũ Hoàng Nam', 11, NULL, 'manual', 2, '2026-12-10', 1, '2026-12-11T09:00:00.000Z', 2, '2026-12-09T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO activities (id, workspace_id, candidate_id, application_id, kind, content, actor_id, created_at) VALUES (1, 1, 1, 1, 'system', 'Nộp hồ sơ vào Nhân viên kinh doanh qua trang tuyển dụng (nguồn: Facebook).', NULL, '2026-12-13T09:00:00.000Z');
INSERT INTO activities (id, workspace_id, candidate_id, application_id, kind, content, actor_id, created_at) VALUES (2, 1, 2, 2, 'system', 'Thêm hồ sơ ứng tuyển vào Nhân viên kinh doanh.', 2, '2026-12-14T09:00:00.000Z');
INSERT INTO activities (id, workspace_id, candidate_id, application_id, kind, content, actor_id, created_at) VALUES (3, 1, 10, 15, 'system', 'Lên lịch Phỏng vấn vòng 1.', 2, '2026-12-13T09:00:00.000Z');
INSERT INTO activities (id, workspace_id, candidate_id, application_id, kind, content, actor_id, created_at) VALUES (4, 1, 8, 13, 'note', 'Ứng viên có kinh nghiệm làm kế toán tổng hợp 3 năm tại doanh nghiệp thương mại.', 2, '2026-12-12T09:00:00.000Z');
INSERT INTO activities (id, workspace_id, candidate_id, application_id, kind, content, actor_id, created_at) VALUES (5, 1, 5, 12, 'email', 'Đã soạn email: Mời phỏng vấn', 2, '2026-12-11T09:00:00.000Z');
INSERT INTO activities (id, workspace_id, candidate_id, application_id, kind, content, actor_id, created_at) VALUES (6, 1, 11, 18, 'system', 'Đã nhận việc (tin Nhân viên kinh doanh)', 2, '2026-12-05T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (1, 1, 'Vũ Hoàng Nam', 'vuhoangnam@gmail.com', '0911009988', 1, 'Nhân viên kinh doanh', 'Hà Nội', '2026-12-05', 'probation', 'probation', NULL, 12000000, 18, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (2, 1, 'Nguyễn Thị Lan', 'lan@hoasen.vn', '0901234501', 6, 'Trưởng nhóm Tuyển dụng', 'Hà Nội', '2023-03-15', 'indefinite', 'active', NULL, 22000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (3, 1, 'Phạm Minh Châu', 'chau@hoasen.vn', '0901234502', 6, 'Giám đốc điều hành', 'Hà Nội', '2021-01-10', 'indefinite', 'active', NULL, 35000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (4, 1, 'Lê Anh Tuấn', 'tuan@hoasen.vn', '0901234503', 1, 'Trưởng phòng Kinh doanh', 'Hà Nội', '2022-06-01', 'indefinite', 'active', NULL, 28000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (5, 1, 'Đỗ Thu Trang', 'trang@hoasen.vn', '0901234504', 3, 'Trưởng nhóm Kỹ thuật', 'TP. Hồ Chí Minh', '2022-09-12', 'indefinite', 'active', NULL, 32000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (6, 1, 'Trần Văn Hải', 'hai@hoasen.vn', '0901234505', 3, 'Lập trình viên Backend', 'TP. Hồ Chí Minh', '2023-05-20', 'fixed_term', 'active', NULL, 25000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (7, 1, 'Ngô Thị Mai', 'mai@hoasen.vn', '0901234506', 4, 'Kế toán trưởng', 'Hà Nội', '2021-11-01', 'indefinite', 'active', NULL, 26000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (8, 1, 'Bùi Đức Anh', 'ducanh@hoasen.vn', '0901234507', 2, 'Trưởng nhóm Marketing', 'Hà Nội', '2023-08-14', 'fixed_term', 'active', NULL, 21000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (9, 1, 'Hoàng Thị Yến', 'yen@hoasen.vn', '0901234508', 5, 'Chuyên viên CSKH', 'Đà Nẵng', '2024-02-01', 'fixed_term', 'active', NULL, 11000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (10, 1, 'Đặng Quang Vinh', 'vinh@hoasen.vn', '0901234509', 1, 'Chuyên viên kinh doanh', 'Hà Nội', '2024-04-10', 'fixed_term', 'active', NULL, 14000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (11, 1, 'Võ Minh Thư', 'thu@hoasen.vn', '0901234510', 2, 'Content Marketing', 'Hà Nội', '2024-07-01', 'fixed_term', 'active', NULL, 13000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (12, 1, 'Lê Quốc Trung', 'trung@hoasen.vn', '0901234511', 3, 'QA Engineer', 'TP. Hồ Chí Minh', '2024-09-01', 'fixed_term', 'active', NULL, 18000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (13, 1, 'Phan Thị Hương', 'huong@hoasen.vn', '0901234512', 4, 'Kế toán viên', 'Hà Nội', '2025-01-15', 'fixed_term', 'active', NULL, 12000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (14, 1, 'Nguyễn Bảo Long', 'long@hoasen.vn', '0901234513', 1, 'Nhân viên kinh doanh', 'Hà Nội', '2026-11-25', 'probation', 'probation', NULL, 10000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (15, 1, 'Trần Ngọc Diệp', 'diep@hoasen.vn', '0901234514', 5, 'Nhân viên CSKH', 'Đà Nẵng', '2026-11-30', 'probation', 'probation', NULL, 8500000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (16, 1, 'Phạm Văn Sơn', 'son@hoasen.vn', '0901234515', 3, 'Lập trình viên Mobile', 'TP. Hồ Chí Minh', '2023-02-01', 'fixed_term', 'left', '2026-11-15', 22000000, NULL, '2026-11-15T09:00:00.000Z', '2026-12-14T09:00:00.000Z');
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (9, 1, 'employee', 1, 'Hợp đồng lao động', 'HopDong-1.pdf', 'application/pdf', 12480, 'seed/emp-doc-1.pdf', 1, '2026-12-10T09:00:00.000Z');
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (10, 1, 'employee', 2, 'Hợp đồng lao động', 'HopDong-2.pdf', 'application/pdf', 12480, 'seed/emp-doc-2.pdf', 1, '2026-12-10T09:00:00.000Z');
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (11, 1, 'employee', 3, 'Hợp đồng lao động', 'HopDong-3.pdf', 'application/pdf', 12480, 'seed/emp-doc-3.pdf', 1, '2026-12-10T09:00:00.000Z');
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (12, 1, 'employee', 4, 'Hợp đồng lao động', 'HopDong-4.pdf', 'application/pdf', 12480, 'seed/emp-doc-4.pdf', 1, '2026-12-10T09:00:00.000Z');
INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (13, 1, 'employee', 5, 'Hợp đồng lao động', 'HopDong-5.pdf', 'application/pdf', 12480, 'seed/emp-doc-5.pdf', 1, '2026-12-10T09:00:00.000Z');
