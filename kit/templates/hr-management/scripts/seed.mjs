import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const outPath = path.join(rootDir, 'backend', 'db', 'seed.sql');

// Hash for "demo123" (PBKDF2-SHA256, 100000 iterations)
const DEMO_HASH = 'LN1JQSGqHxPtfv7ql5gVAzUceq3gc9B5lSmLU+80J/E=';
const DEMO_SALT = '1mdJbcLJzn0n/tEzT5AggQ==';

function addDays(base, days) {
  const d = new Date(base.getTime() + days * 86400_000);
  return d.toISOString().slice(0, 10);
}

function addDaysIso(base, days, time = '09:00:00.000Z') {
  return `${addDays(base, days)}T${time}`;
}

function esc(val) {
  if (val === null || val === undefined) return 'NULL';
  if (typeof val === 'number') return String(val);
  return `'${String(val).replace(/'/g, "''")}'`;
}

const now = new Date();
const today = addDays(now, 0);
const lines = [];

lines.push('-- Demo data for LOCAL runs only. Safe to run multiple times.');
lines.push('PRAGMA foreign_keys = OFF;');
lines.push('DELETE FROM public_submissions;');
lines.push('DELETE FROM employees;');
lines.push('DELETE FROM tasks;');
lines.push('DELETE FROM activities;');
lines.push('DELETE FROM scorecard_ratings;');
lines.push('DELETE FROM scorecards;');
lines.push('DELETE FROM interview_interviewers;');
lines.push('DELETE FROM interviews;');
lines.push('DELETE FROM documents;');
lines.push('DELETE FROM candidate_labels;');
lines.push('DELETE FROM applications;');
lines.push('DELETE FROM candidates;');
lines.push('DELETE FROM job_criteria;');
lines.push('DELETE FROM job_members;');
lines.push('DELETE FROM jobs;');
lines.push('DELETE FROM workspace_invite_codes;');
lines.push('DELETE FROM email_templates;');
lines.push('DELETE FROM labels;');
lines.push('DELETE FROM pipeline_stages;');
lines.push('DELETE FROM default_criteria;');
lines.push('DELETE FROM departments;');
lines.push('DELETE FROM workspace_settings;');
lines.push('DELETE FROM workspace_members;');
lines.push('DELETE FROM workspaces;');
lines.push("DELETE FROM users WHERE username IN ('demo', 'tuyendung', 'phongvan', 'kythuat');");
lines.push('PRAGMA foreign_keys = ON;');
lines.push('');

// Users (id 1..4)
const users = [
  [1, 'demo', 'Phạm Minh Châu'],
  [2, 'tuyendung', 'Nguyễn Thị Lan'],
  [3, 'phongvan', 'Lê Anh Tuấn'],
  [4, 'kythuat', 'Đỗ Thu Trang'],
];
for (const [id, username, displayName] of users) {
  lines.push(
    `INSERT INTO users (id, username, display_name, password_hash, password_salt, password_iterations, created_at) VALUES (${id}, ${esc(username)}, ${esc(displayName)}, ${esc(DEMO_HASH)}, ${esc(DEMO_SALT)}, 100000, '${addDaysIso(now, -60)}');`,
  );
}

// Workspaces
lines.push(
  `INSERT INTO workspaces (id, name, color, created_by, created_at, updated_at) VALUES (1, 'Công ty TNHH Hoa Sen', 'blue', 1, '${addDaysIso(now, -60)}', '${addDaysIso(now, -1)}');`,
);
lines.push(
  `INSERT INTO workspaces (id, name, color, created_by, created_at, updated_at) VALUES (2, 'Cửa hàng Mộc Lan', 'teal', 2, '${addDaysIso(now, -45)}', '${addDaysIso(now, -2)}');`,
);

// Workspace members
const members = [
  [1, 1, 'owner', -60],
  [1, 2, 'recruiter', -58],
  [1, 3, 'interviewer', -55],
  [1, 4, 'interviewer', -50],
  [2, 2, 'owner', -45],
  [2, 1, 'interviewer', -40],
];
for (const [ws, uid, role, d] of members) {
  lines.push(
    `INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (${ws}, ${uid}, ${esc(role)}, '${addDaysIso(now, d)}');`,
  );
}

// Workspace settings
lines.push(
  `INSERT INTO workspace_settings (workspace_id, contact_email, careers_slug, careers_enabled, careers_intro, ip_salt) VALUES (1, 'tuyendung@hoasen.vn', 'hoa-sen', 1, 'Cùng Hoa Sen xây dựng môi trường làm việc minh bạch, năng động và gắn kết.', 'hoa-sen-salt-2026');`,
);
lines.push(
  `INSERT INTO workspace_settings (workspace_id, contact_email, careers_slug, careers_enabled, careers_intro, ip_salt) VALUES (2, 'moclan@example.vn', 'moc-lan', 1, 'Tuyển dụng nhân sự bán lẻ và vận hành cửa hàng Mộc Lan.', 'moc-lan-salt-2026');`,
);

// Invite code pending
lines.push(
  `INSERT INTO workspace_invite_codes (id, workspace_id, code, role, created_by, expires_at, created_at) VALUES (1, 1, 'K7M2-QX9A', 'recruiter', 1, '${addDaysIso(now, 7)}', '${addDaysIso(now, -1)}');`,
);

// Departments (ws 1: 1..6, ws 2: 7)
const depts = [
  [1, 1, 'Kinh doanh', 'blue'],
  [2, 1, 'Marketing', 'purple'],
  [3, 1, 'Kỹ thuật', 'teal'],
  [4, 1, 'Kế toán', 'green'],
  [5, 1, 'Chăm sóc khách hàng', 'orange'],
  [6, 1, 'Hành chính nhân sự', 'yellow'],
  [7, 2, 'Bán hàng', 'teal'],
];
for (const [id, ws, name, color] of depts) {
  lines.push(
    `INSERT INTO departments (id, workspace_id, name, color, created_at) VALUES (${id}, ${ws}, ${esc(name)}, ${esc(color)}, '${addDaysIso(now, -60)}');`,
  );
}

// Default criteria
const defCriteria = [
  'Chuyên môn',
  'Kỹ năng giao tiếp',
  'Thái độ và động lực',
  'Phù hợp văn hoá',
];
for (const ws of [1, 2]) {
  defCriteria.forEach((label, idx) => {
    lines.push(
      `INSERT INTO default_criteria (workspace_id, label, position) VALUES (${ws}, ${esc(label)}, ${idx});`,
    );
  });
}

// Pipeline stages
const stages = [
  ['applied', 'Ứng tuyển', 0, 'open'],
  ['screening', 'Sàng lọc', 1, 'open'],
  ['interview', 'Phỏng vấn', 2, 'open'],
  ['offer', 'Đề nghị', 3, 'open'],
  ['hired', 'Nhận việc', 4, 'won'],
];
for (const ws of [1, 2]) {
  for (const [key, label, pos, kind] of stages) {
    lines.push(
      `INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (${ws}, ${esc(key)}, ${esc(label)}, ${pos}, ${esc(kind)});`,
    );
  }
}

// Labels
const labels = [
  [1, 1, 'Ưu tiên', 'uu tien', 'red'],
  [2, 1, 'Có kinh nghiệm ngành', 'co kinh nghiem nganh', 'blue'],
  [3, 1, 'Cần tiếng Anh', 'can tieng anh', 'purple'],
];
for (const [id, ws, name, key, color] of labels) {
  lines.push(
    `INSERT INTO labels (id, workspace_id, name, name_key, color, created_at, updated_at) VALUES (${id}, ${ws}, ${esc(name)}, ${esc(key)}, ${esc(color)}, '${addDaysIso(now, -55)}', '${addDaysIso(now, -55)}');`,
  );
}

// Email templates
const emailTemplates = [
  [1, 'Xác nhận đã nhận hồ sơ', 'Xác nhận đã nhận hồ sơ ứng tuyển vị trí {vi_tri}', 'Chào {ten_ung_vien},\n\nCảm ơn bạn đã ứng tuyển vị trí {vi_tri} tại {ten_cong_ty}. Bộ phận nhân sự đã nhận được hồ sơ của bạn và sẽ phản hồi trong vòng 3–5 ngày làm việc.\n\nTrân trọng,\n{nguoi_gui}'],
  [2, 'Mời phỏng vấn', 'Mời phỏng vấn vị trí {vi_tri} tại {ten_cong_ty}', 'Chào {ten_ung_vien},\n\n{ten_cong_ty} trân trọng mời bạn tham gia buổi phỏng vấn cho vị trí {vi_tri}.\n- Thời gian: {thoi_gian_phong_van}\n- Hình thức: {hinh_thuc_phong_van}\n- Địa điểm / Liên kết: {dia_diem_phong_van}\n\nVui lòng phản hồi email này để xác nhận tham dự.\n\nTrân trọng,\n{nguoi_gui}'],
  [3, 'Đề nghị nhận việc', 'Thư mời nhận việc vị trí {vi_tri} tại {ten_cong_ty}', 'Chào {ten_ung_vien},\n\nChúc mừng bạn đã vượt qua các vòng phỏng vấn! {ten_cong_ty} trân trọng gửi đến bạn thư mời nhận việc cho vị trí {vi_tri}.\n\nVui lòng liên hệ lại nếu bạn có bất kỳ câu hỏi nào.\n\nTrân trọng,\n{nguoi_gui}'],
  [4, 'Từ chối sau sàng lọc', 'Phản hồi hồ sơ ứng tuyển vị trí {vi_tri}', 'Chào {ten_ung_vien},\n\nCảm ơn bạn đã quan tâm đến vị trí {vi_tri} tại {ten_cong_ty}. Sau khi xem xét kỹ hồ sơ, chúng tôi nhận thấy kinh nghiệm hiện tại chưa hoàn toàn phù hợp với yêu cầu đợt này.\n\nChúc bạn sớm tìm được cơ hội phù hợp.\n\nTrân trọng,\n{nguoi_gui}'],
  [5, 'Từ chối sau phỏng vấn', 'Kết quả phỏng vấn vị trí {vi_tri} tại {ten_cong_ty}', 'Chào {ten_ung_vien},\n\nCảm ơn bạn đã dành thời gian tham gia phỏng vấn vị trí {vi_tri}. Tuy nhiên, chúng tôi quyết định lựa chọn ứng viên phù hợp hơn cho giai đoạn hiện tại.\n\nRất mong có dịp hợp tác trong tương lai.\n\nTrân trọng,\n{nguoi_gui}'],
];
emailTemplates.forEach(([id, name, subject, body], idx) => {
  lines.push(
    `INSERT INTO email_templates (id, workspace_id, name, subject, body, position, created_at, updated_at) VALUES (${id}, 1, ${esc(name)}, ${esc(subject)}, ${esc(body)}, ${idx}, '${addDaysIso(now, -55)}', '${addDaysIso(now, -55)}');`,
  );
});

// Jobs (1..6 in ws 1)
const jobs = [
  [1, 1, 'Nhân viên kinh doanh', 1, 'Hà Nội', 'full_time', 2, 10000000, 15000000, 1, 'Phát triển khách hàng doanh nghiệp, tư vấn giải pháp và chăm sóc hợp đồng.', 'Kinh nghiệm bán hàng B2B từ 1 năm, giao tiếp tự tin.', 'Lương cứng + hoa hồng hấp dẫn, bảo hiểm đầy đủ.', addDays(now, 21), 2, 'open', -30, null],
  [2, 1, 'Kế toán tổng hợp', 4, 'Hà Nội', 'full_time', 1, 12000000, 16000000, 1, 'Hạch toán nghiệp vụ phát sinh, lập báo cáo thuế và báo cáo tài chính định kỳ.', 'Tốt nghiệp chuyên ngành Kế toán, thành thạo phần mềm MISA.', 'Thưởng tháng 13, nghỉ phép 12 ngày/năm.', addDays(now, 15), 2, 'open', -25, null],
  [3, 1, 'Lập trình viên Frontend', 3, 'TP. Hồ Chí Minh', 'full_time', 1, 18000000, 28000000, 1, 'Phát triển giao diện web bằng React, TypeScript và tối ưu trải nghiệm người dùng.', 'Có từ 2 năm kinh nghiệm React/TypeScript, am hiểu Tailwind CSS.', 'Làm việc linh hoạt, cấp MacBook, review lương 2 lần/năm.', addDays(now, 30), 2, 'open', -20, null],
  [4, 1, 'Nhân viên chăm sóc khách hàng', 5, 'Đà Nẵng', 'part_time', 3, null, null, 0, 'Tiếp nhận và giải đáp thắc mắc khách hàng qua điện thoại và chat.', 'Giọng nói dễ nghe, kiên nhẫn, có thể làm ca.', 'Phụ cấp ăn trưa, đào tạo bài bản.', addDays(now, 10), 2, 'paused', -18, null],
  [5, 1, 'Chuyên viên Marketing', 2, 'Hà Nội', 'full_time', 1, 14000000, 20000000, 1, 'Lên kế hoạch nội dung, chạy chiến dịch quảng cáo số và đo lường hiệu quả.', 'Kinh nghiệm Digital Marketing 1–2 năm.', 'Ngân sách đào tạo hàng năm.', addDays(now, 40), 2, 'draft', null, null],
  [6, 1, 'Thực tập sinh nhân sự', 6, 'Hà Nội', 'intern', 2, 4000000, 6000000, 1, 'Hỗ trợ đăng tin, sàng lọc hồ sơ và sắp xếp lịch phỏng vấn.', 'Sinh viên năm cuối ngành Quản trị nhân lực.', 'Trợ cấp thực tập, cơ hội lên chính thức.', addDays(now, -5), 2, 'closed', -50, addDaysIso(now, -3)],
];
for (const [id, ws, title, dept, loc, etype, hc, smin, smax, svis, desc, req, ben, dl, owner, status, pub, closed] of jobs) {
  lines.push(
    `INSERT INTO jobs (id, workspace_id, title, department_id, location, employment_type, headcount, salary_min, salary_max, salary_visible, description, requirements, benefits, deadline, owner_id, status, published_at, closed_at, created_at, updated_at) VALUES (${id}, ${ws}, ${esc(title)}, ${dept}, ${esc(loc)}, ${esc(etype)}, ${hc}, ${esc(smin)}, ${esc(smax)}, ${svis}, ${esc(desc)}, ${esc(req)}, ${esc(ben)}, ${esc(dl)}, ${owner}, ${esc(status)}, ${pub !== null ? esc(addDaysIso(now, pub)) : 'NULL'}, ${esc(closed)}, '${addDaysIso(now, -50)}', '${addDaysIso(now, -2)}');`,
  );
}

// Job members (job 1 -> Tuan (3), job 3 -> Trang (4))
lines.push('INSERT INTO job_members (job_id, user_id) VALUES (1, 3);');
lines.push('INSERT INTO job_members (job_id, user_id) VALUES (3, 4);');

// Job criteria (4 per job)
let critId = 1;
for (let j = 1; j <= 6; j++) {
  defCriteria.forEach((label, idx) => {
    lines.push(
      `INSERT INTO job_criteria (id, job_id, label, position) VALUES (${critId++}, ${j}, ${esc(label)}, ${idx});`,
    );
  });
}

// Candidates (20 candidates)
const candidateData = [
  [1, 'Trần Thu Hà', 'tranthuha@gmail.com', '0912345678', 'Hà Nội', 'Nhân viên kinh doanh', 'facebook', -2],
  [2, 'Phạm Quốc Huy', 'phamquochuy@gmail.com', '0987654321', 'Hà Nội', 'Chuyên viên bán hàng', 'topcv', -1],
  [3, 'Lê Thu Hà', 'lethuha@gmail.com', '0905112233', 'TP. Hồ Chí Minh', 'Frontend Developer', 'linkedin', -4],
  [4, 'Hoàng Đức Minh', 'hoangducminh@gmail.com', '0938445566', 'Hà Nội', 'Kế toán viên', 'vietnamworks', -6],
  [5, 'Đặng Mỹ Linh', 'dangmylinh@gmail.com', '0977889900', 'TP. Hồ Chí Minh', 'React Developer', 'careers_page', -8],
  [6, 'Bùi Gia Bảo', 'buigiabao@gmail.com', '0918223344', 'Hà Nội', 'Tư vấn bán hàng', 'referral', -10],
  [7, 'Võ Thanh Tâm', 'vothanhtam@gmail.com', '0966554433', 'Đà Nẵng', 'Chăm sóc khách hàng', 'facebook', -12],
  [8, 'Ngô Bảo Ngọc', 'ngobaongoc@gmail.com', '0944332211', 'Hà Nội', 'Kế toán nội bộ', 'topcv', -14],
  [9, 'Trịnh Văn Khoa', 'trinhvankhoa@gmail.com', '0933221100', 'TP. Hồ Chí Minh', 'UI Engineer', 'linkedin', -16],
  [10, 'Đinh Thảo Vy', 'dinhthaovy@gmail.com', '0922110099', 'Hà Nội', 'Nhân viên kinh doanh', 'careers_page', -18],
  [11, 'Vũ Hoàng Nam', 'vuhoangnam@gmail.com', '0911009988', 'Hà Nội', 'Chuyên viên kinh doanh', 'referral', -25],
  [12, 'Nguyễn Minh Khôi', 'nguyenminhkhoi@gmail.com', '0988776655', 'TP. Hồ Chí Minh', 'Frontend Engineer', 'topcv', -3],
  [13, 'Phan Ngọc Anh', 'phanngocanh@gmail.com', '0977665544', 'Hà Nội', 'Kế toán thuế', 'vietnamworks', -5],
  [14, 'Lý Gia Hân', 'lygiahan@gmail.com', '0966443322', 'Hà Nội', 'Nhân viên tư vấn', 'facebook', -7],
  [15, 'Trương Quốc Đạt', 'truongquocdat@gmail.com', '0955332211', 'Đà Nẵng', 'Hỗ trợ khách hàng', 'other', -9],
  [16, 'Dương Khánh Linh', 'duongkhanhlinh@gmail.com', '0944221100', 'Hà Nội', 'Thực tập sinh HR', 'careers_page', -35],
  [17, 'Huỳnh Tấn Phát', 'huynhtanphat@gmail.com', '0933110099', 'TP. Hồ Chí Minh', 'Web Developer', 'linkedin', -11],
  [18, 'Mai Phương Thảo', 'maiphuongthao@gmail.com', '0922009988', 'Hà Nội', 'Kế toán tổng hợp', 'topcv', -15],
  [19, 'Tô Văn Hùng', 'tovanhung@gmail.com', '0919887766', 'Hà Nội', 'Sales Executive', 'vietnamworks', -20],
  [20, 'Châu Bảo Trâm', 'chaubaotram@gmail.com', '0908776655', 'TP. Hồ Chí Minh', 'Frontend Dev', 'referral', -28],
];
for (const [id, name, email, phone, loc, headline, src, d] of candidateData) {
  lines.push(
    `INSERT INTO candidates (id, workspace_id, full_name, email, phone, location, headline, source, last_activity_at, created_by, created_at, updated_at) VALUES (${id}, 1, ${esc(name)}, ${esc(email)}, ${esc(phone)}, ${esc(loc)}, ${esc(headline)}, ${esc(src)}, '${addDaysIso(now, d)}', 2, '${addDaysIso(now, d)}', '${addDaysIso(now, d)}');`,
  );
}

// Files (8 sample CVs for candidates 1..8)
for (let i = 1; i <= 8; i++) {
  const isDocx = i === 8;
  const orig = isDocx ? `CV-UngVien-${i}.docx` : `CV-UngVien-${i}.pdf`;
  const ctype = isDocx
    ? 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    : 'application/pdf';
  lines.push(
    `INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (${i}, 1, 'candidate', ${i}, ${esc(orig)}, ${esc(orig)}, ${esc(ctype)}, 12480, 'seed/sample-cv-${i}.${isDocx ? 'docx' : 'pdf'}', 2, '${addDaysIso(now, -i)}');`,
  );
  lines.push(`UPDATE candidates SET primary_file_id = ${i} WHERE id = ${i};`);
}

// Candidate labels
lines.push('INSERT INTO candidate_labels (candidate_id, label_id) VALUES (1, 1), (1, 2), (3, 1), (3, 3), (5, 2), (11, 2);');

// Applications (22 applications: 6 applied (2 unseen), 5 screening, 4 interview, 2 offer, 1 hired, 4 rejected)
const apps = [
  // applied (6)
  [1, 1, 1, 'applied', 0, 'active', null, null, null, null, null, -2],
  [2, 2, 1, 'applied', 1, 'active', null, null, null, null, null, -1],
  [3, 12, 3, 'applied', 2, 'active', null, null, null, null, addDaysIso(now, -3), -3],
  [4, 13, 2, 'applied', 3, 'active', null, null, null, null, addDaysIso(now, -4), -5],
  [5, 14, 1, 'applied', 4, 'active', null, null, null, null, addDaysIso(now, -5), -7],
  [6, 15, 4, 'applied', 5, 'active', null, null, null, null, addDaysIso(now, -6), -9],
  // screening (5)
  [7, 3, 3, 'screening', 0, 'active', null, null, null, null, addDaysIso(now, -3), -4],
  [8, 4, 2, 'screening', 1, 'active', null, null, null, null, addDaysIso(now, -4), -6],
  [9, 6, 1, 'screening', 2, 'active', null, null, null, null, addDaysIso(now, -5), -10],
  [10, 7, 4, 'screening', 3, 'active', null, null, null, null, addDaysIso(now, -6), -12],
  [11, 17, 3, 'screening', 4, 'active', null, null, null, null, addDaysIso(now, -7), -11],
  // interview (4)
  [12, 5, 3, 'interview', 0, 'active', null, null, null, null, addDaysIso(now, -4), -8],
  [13, 8, 2, 'interview', 1, 'active', null, null, null, null, addDaysIso(now, -5), -14],
  [14, 9, 3, 'interview', 2, 'active', null, null, null, null, addDaysIso(now, -6), -16],
  [15, 10, 1, 'interview', 3, 'active', null, null, null, null, addDaysIso(now, -7), -18],
  // offer (2)
  [16, 18, 2, 'offer', 0, 'active', null, null, null, null, addDaysIso(now, -5), -15],
  [17, 20, 3, 'offer', 1, 'active', null, null, null, null, addDaysIso(now, -6), -28],
  // hired (1)
  [18, 11, 1, 'hired', 0, 'active', null, null, addDaysIso(now, -10), 1, addDaysIso(now, -12), -25],
  // rejected (4)
  [19, 16, 6, 'screening', 0, 'rejected', addDaysIso(now, -20), 'Chưa đủ kinh nghiệm', null, null, addDaysIso(now, -25), -35],
  [20, 19, 1, 'interview', 0, 'rejected', addDaysIso(now, -12), 'Không đạt phỏng vấn', null, null, addDaysIso(now, -15), -20],
  [21, 3, 1, 'applied', 0, 'rejected', addDaysIso(now, -8), 'Ứng viên rút hồ sơ', null, null, addDaysIso(now, -10), -11],
  [22, 10, 2, 'screening', 0, 'rejected', addDaysIso(now, -7), 'Mức lương không phù hợp', null, null, addDaysIso(now, -9), -13],
];
for (const [id, candId, jobId, stage, pos, status, rejAt, rejReason, hiredAt, empId, seenAt, d] of apps) {
  lines.push(
    `INSERT INTO applications (id, workspace_id, candidate_id, job_id, stage_key, position, status, rejected_at, reject_reason, hired_at, won_at, stage_changed_at, employee_id, seen_at, applied_at, updated_at) VALUES (${id}, 1, ${candId}, ${jobId}, ${esc(stage)}, ${pos}, ${esc(status)}, ${esc(rejAt)}, ${esc(rejReason)}, ${esc(hiredAt)}, ${esc(hiredAt)}, '${addDaysIso(now, d)}', ${esc(empId)}, ${esc(seenAt)}, '${addDaysIso(now, d)}', '${addDaysIso(now, d)}');`,
  );
}

// Interviews (6)
const interviews = [
  [1, 15, 'Phỏng vấn vòng 1', addDaysIso(now, 0, '02:00:00.000Z'), 60, 'in_person', 'Phòng họp A, Tầng 4', 'scheduled'],
  [2, 12, 'Phỏng vấn kỹ thuật', addDaysIso(now, 2, '07:00:00.000Z'), 60, 'video', 'https://meet.google.com/hoa-sen-fe', 'scheduled'],
  [3, 13, 'Phỏng vấn chuyên môn', addDaysIso(now, -3, '03:00:00.000Z'), 60, 'in_person', 'Phòng họp B', 'scheduled'],
  [4, 14, 'Phỏng vấn vòng 1', addDaysIso(now, -5, '08:00:00.000Z'), 45, 'video', 'https://meet.google.com/hoa-sen-ui', 'scheduled'],
  [5, 20, 'Phỏng vấn vòng 1', addDaysIso(now, -14, '02:30:00.000Z'), 60, 'in_person', 'Phòng họp A', 'scheduled'],
  [6, 15, 'Trao đổi nhanh qua điện thoại', addDaysIso(now, -1, '04:00:00.000Z'), 30, 'phone', '0922110099', 'cancelled'],
];
for (const [id, appId, title, sched, dur, fmt, loc, status] of interviews) {
  lines.push(
    `INSERT INTO interviews (id, workspace_id, application_id, title, scheduled_at, duration_minutes, format, location_or_link, status, created_by, created_at, updated_at) VALUES (${id}, 1, ${appId}, ${esc(title)}, ${esc(sched)}, ${dur}, ${esc(fmt)}, ${esc(loc)}, ${esc(status)}, 2, '${addDaysIso(now, -15)}', '${addDaysIso(now, -1)}');`,
  );
}

// Interview interviewers
lines.push('INSERT INTO interview_interviewers (interview_id, user_id) VALUES (1, 3), (1, 2), (2, 4), (3, 2), (3, 3), (4, 4), (5, 3), (6, 2);');

// Scorecards (3 submitted: interview 3 has 1/2 (missing Tuan), interview 4 has pass, interview 5 has fail)
lines.push(
  `INSERT INTO scorecards (id, workspace_id, interview_id, interviewer_id, recommendation, overall_comment, submitted_at, updated_at) VALUES (1, 1, 3, 2, 'pass', 'Nắm chắc nghiệp vụ kế toán thuế, giao tiếp rõ ràng.', '${addDaysIso(now, -2)}', '${addDaysIso(now, -2)}');`,
);
lines.push(
  `INSERT INTO scorecards (id, workspace_id, interview_id, interviewer_id, recommendation, overall_comment, submitted_at, updated_at) VALUES (2, 1, 4, 4, 'pass', 'Tư duy UI tốt, phản biện kỹ thuật ổn.', '${addDaysIso(now, -4)}', '${addDaysIso(now, -4)}');`,
);
lines.push(
  `INSERT INTO scorecards (id, workspace_id, interview_id, interviewer_id, recommendation, overall_comment, submitted_at, updated_at) VALUES (3, 1, 5, 3, 'fail', 'Chưa đáp ứng được yêu cầu doanh số B2B.', '${addDaysIso(now, -13)}', '${addDaysIso(now, -13)}');`,
);

// Scorecard ratings (job 2 criteria: 5..8, job 3 criteria: 9..12, job 1 criteria: 1..4)
lines.push('INSERT INTO scorecard_ratings (scorecard_id, criterion_id, score, comment) VALUES (1, 5, 4, NULL), (1, 6, 4, NULL), (1, 7, 5, NULL), (1, 8, 4, NULL);');
lines.push('INSERT INTO scorecard_ratings (scorecard_id, criterion_id, score, comment) VALUES (2, 9, 4, NULL), (2, 10, 4, NULL), (2, 11, 5, NULL), (2, 12, 4, NULL);');
lines.push('INSERT INTO scorecard_ratings (scorecard_id, criterion_id, score, comment) VALUES (3, 1, 2, NULL), (3, 2, 2, NULL), (3, 3, 2, NULL), (3, 4, 2, NULL);');

// Tasks (6 tasks)
const tasks = [
  [1, 'Chấm phiếu: Ngô Bảo Ngọc', 8, 3, 'scorecard', 3, addDays(now, -1), 0],
  [2, 'Chấm phiếu: Đinh Thảo Vy', 10, 1, 'scorecard', 3, today, 0],
  [3, 'Gọi xác nhận lịch phỏng vấn Đặng Mỹ Linh', 5, null, 'manual', 2, addDays(now, 1), 0],
  [4, 'Chuẩn bị thư mời nhận việc cho Mai Phương Thảo', 18, null, 'manual', 2, addDays(now, 2), 0],
  [5, 'Kiểm tra tham chiếu ứng viên Châu Bảo Trâm', 20, null, 'manual', 1, addDays(now, 3), 0],
  [6, 'Hoàn tất thủ tục nhận việc Vũ Hoàng Nam', 11, null, 'manual', 2, addDays(now, -5), 1],
];
for (const [id, title, candId, intId, kind, assignee, due, done] of tasks) {
  lines.push(
    `INSERT INTO tasks (id, workspace_id, title, candidate_id, interview_id, kind, assignee_id, due_date, done, done_at, created_by, created_at, updated_at) VALUES (${id}, 1, ${esc(title)}, ${candId}, ${esc(intId)}, ${esc(kind)}, ${assignee}, ${esc(due)}, ${done}, ${done ? esc(addDaysIso(now, -4)) : 'NULL'}, 2, '${addDaysIso(now, -6)}', '${addDaysIso(now, -1)}');`,
  );
}

// Activities (recent entries + 8 weeks spread)
const actList = [
  [1, 1, 1, 'system', 'Nộp hồ sơ vào Nhân viên kinh doanh qua trang tuyển dụng (nguồn: Facebook).', null, -2],
  [2, 2, 2, 'system', 'Thêm hồ sơ ứng tuyển vào Nhân viên kinh doanh.', 2, -1],
  [3, 10, 15, 'system', 'Lên lịch Phỏng vấn vòng 1.', 2, -2],
  [4, 8, 13, 'note', 'Ứng viên có kinh nghiệm làm kế toán tổng hợp 3 năm tại doanh nghiệp thương mại.', 2, -3],
  [5, 5, 12, 'email', 'Đã soạn email: Mời phỏng vấn', 2, -4],
  [6, 11, 18, 'system', 'Đã nhận việc (tin Nhân viên kinh doanh)', 2, -10],
];
for (const [id, candId, appId, kind, content, actor, d] of actList) {
  lines.push(
    `INSERT INTO activities (id, workspace_id, candidate_id, application_id, kind, content, actor_id, created_at) VALUES (${id}, 1, ${candId}, ${appId}, ${esc(kind)}, ${esc(content)}, ${esc(actor)}, '${addDaysIso(now, d)}');`,
  );
}

// Employees (16 employees across 6 departments: 12 active, 3 probation, 1 left)
const employees = [
  [1, 'Vũ Hoàng Nam', 'vuhoangnam@gmail.com', '0911009988', 1, 'Nhân viên kinh doanh', 'Hà Nội', addDays(now, -10), 'probation', 'probation', null, 12000000, 18],
  [2, 'Nguyễn Thị Lan', 'lan@hoasen.vn', '0901234501', 6, 'Trưởng nhóm Tuyển dụng', 'Hà Nội', '2023-03-15', 'indefinite', 'active', null, 22000000, null],
  [3, 'Phạm Minh Châu', 'chau@hoasen.vn', '0901234502', 6, 'Giám đốc điều hành', 'Hà Nội', '2021-01-10', 'indefinite', 'active', null, 35000000, null],
  [4, 'Lê Anh Tuấn', 'tuan@hoasen.vn', '0901234503', 1, 'Trưởng phòng Kinh doanh', 'Hà Nội', '2022-06-01', 'indefinite', 'active', null, 28000000, null],
  [5, 'Đỗ Thu Trang', 'trang@hoasen.vn', '0901234504', 3, 'Trưởng nhóm Kỹ thuật', 'TP. Hồ Chí Minh', '2022-09-12', 'indefinite', 'active', null, 32000000, null],
  [6, 'Trần Văn Hải', 'hai@hoasen.vn', '0901234505', 3, 'Lập trình viên Backend', 'TP. Hồ Chí Minh', '2023-05-20', 'fixed_term', 'active', null, 25000000, null],
  [7, 'Ngô Thị Mai', 'mai@hoasen.vn', '0901234506', 4, 'Kế toán trưởng', 'Hà Nội', '2021-11-01', 'indefinite', 'active', null, 26000000, null],
  [8, 'Bùi Đức Anh', 'ducanh@hoasen.vn', '0901234507', 2, 'Trưởng nhóm Marketing', 'Hà Nội', '2023-08-14', 'fixed_term', 'active', null, 21000000, null],
  [9, 'Hoàng Thị Yến', 'yen@hoasen.vn', '0901234508', 5, 'Chuyên viên CSKH', 'Đà Nẵng', '2024-02-01', 'fixed_term', 'active', null, 11000000, null],
  [10, 'Đặng Quang Vinh', 'vinh@hoasen.vn', '0901234509', 1, 'Chuyên viên kinh doanh', 'Hà Nội', '2024-04-10', 'fixed_term', 'active', null, 14000000, null],
  [11, 'Võ Minh Thư', 'thu@hoasen.vn', '0901234510', 2, 'Content Marketing', 'Hà Nội', '2024-07-01', 'fixed_term', 'active', null, 13000000, null],
  [12, 'Lê Quốc Trung', 'trung@hoasen.vn', '0901234511', 3, 'QA Engineer', 'TP. Hồ Chí Minh', '2024-09-01', 'fixed_term', 'active', null, 18000000, null],
  [13, 'Phan Thị Hương', 'huong@hoasen.vn', '0901234512', 4, 'Kế toán viên', 'Hà Nội', '2025-01-15', 'fixed_term', 'active', null, 12000000, null],
  [14, 'Nguyễn Bảo Long', 'long@hoasen.vn', '0901234513', 1, 'Nhân viên kinh doanh', 'Hà Nội', addDays(now, -20), 'probation', 'probation', null, 10000000, null],
  [15, 'Trần Ngọc Diệp', 'diep@hoasen.vn', '0901234514', 5, 'Nhân viên CSKH', 'Đà Nẵng', addDays(now, -15), 'probation', 'probation', null, 8500000, null],
  [16, 'Phạm Văn Sơn', 'son@hoasen.vn', '0901234515', 3, 'Lập trình viên Mobile', 'TP. Hồ Chí Minh', '2023-02-01', 'fixed_term', 'left', addDays(now, -30), 22000000, null],
];
for (const [id, name, email, phone, dept, title, loc, start, ctype, status, leftDate, salary, appId] of employees) {
  lines.push(
    `INSERT INTO employees (id, workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, left_date, base_salary, application_id, created_at, updated_at) VALUES (${id}, 1, ${esc(name)}, ${esc(email)}, ${esc(phone)}, ${dept}, ${esc(title)}, ${esc(loc)}, ${esc(start)}, ${esc(ctype)}, ${esc(status)}, ${esc(leftDate)}, ${salary}, ${esc(appId)}, '${addDaysIso(now, -30)}', '${addDaysIso(now, -1)}');`,
  );
}

// Employee sample files
for (let i = 1; i <= 5; i++) {
  const fid = 8 + i;
  lines.push(
    `INSERT INTO documents (id, workspace_id, owner_type, owner_id, title, original_name, content_type, size_bytes, r2_key, uploaded_by, created_at) VALUES (${fid}, 1, 'employee', ${i}, 'Hợp đồng lao động', 'HopDong-${i}.pdf', 'application/pdf', 12480, 'seed/emp-doc-${i}.pdf', 1, '${addDaysIso(now, -5)}');`,
  );
}

fs.writeFileSync(outPath, `${lines.join('\n')}\n`, 'utf8');
console.log(`Generated ${outPath}`);
