import type { Access } from "../team-workspace/index";
import { BusinessError } from '../../core/errors';
import { parseId } from '../../core/helpers/validation';
import { normalise } from '../../core/utils/text';
import { requireHr as requirePermission } from "../../core/helpers/hr-roles";
import * as orgRepo from './org.repo';
import type {
  DefaultCriteriaInput,
  DepartmentInput,
  EmailTemplateInput,
  UpdateSettingsInput,
} from "./hr-org.schema";

export { findDepartment } from './org.repo';

// Seeds careers page, departments, criteria, pipeline and email templates of a new workspace.
export async function ensureWorkspaceDefaults(db: D1Database, workspaceId: number, name: string, now: string): Promise<void> {
  const baseSlug = normalise(name).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'tuyen-dung';
  let slug = baseSlug.slice(0, 34);
  for (let i = 1; i <= 20; i++) {
    const existing = await db.prepare('SELECT 1 FROM workspace_settings WHERE careers_slug = ?').bind(slug).first();
    if (!existing) break;
    slug = `${baseSlug.slice(0, 30)}-${i}`;
  }
  const ipSalt = crypto.randomUUID();
  const stmts: D1PreparedStatement[] = [
    db.prepare('INSERT INTO workspace_settings (workspace_id, contact_email, careers_slug, careers_enabled, careers_intro, ip_salt) VALUES (?, NULL, ?, 1, ?, ?)')
      .bind(workspaceId, slug, `Cùng ${name} phát triển sự nghiệp.`, ipSalt),
    db.prepare("INSERT INTO departments (workspace_id, name, color, created_at) VALUES (?, 'Kinh doanh', 'blue', ?)").bind(workspaceId, now),
    db.prepare("INSERT INTO departments (workspace_id, name, color, created_at) VALUES (?, 'Kỹ thuật', 'teal', ?)").bind(workspaceId, now),
    db.prepare("INSERT INTO departments (workspace_id, name, color, created_at) VALUES (?, 'Hành chính nhân sự', 'yellow', ?)").bind(workspaceId, now),
  ];
  const criteria = ['Chuyên môn', 'Kỹ năng giao tiếp', 'Thái độ và động lực', 'Phù hợp văn hoá'];
  criteria.forEach((label, idx) => {
    stmts.push(db.prepare('INSERT INTO default_criteria (workspace_id, label, position) VALUES (?, ?, ?)').bind(workspaceId, label, idx));
  });
  const stages: Array<[string, string, number, string]> = [
    ['applied', 'Ứng tuyển', 0, 'open'],
    ['screening', 'Sàng lọc', 1, 'open'],
    ['interview', 'Phỏng vấn', 2, 'open'],
    ['offer', 'Đề nghị', 3, 'open'],
    ['hired', 'Nhận việc', 4, 'won'],
  ];
  for (const [key, label, pos, kind] of stages) {
    stmts.push(db.prepare('INSERT INTO pipeline_stages (workspace_id, key, label, position, kind) VALUES (?, ?, ?, ?, ?)').bind(workspaceId, key, label, pos, kind));
  }
  const templates: Array<[string, string, string]> = [
    ['Xác nhận đã nhận hồ sơ', 'Xác nhận đã nhận hồ sơ ứng tuyển vị trí {vi_tri}', 'Chào {ten_ung_vien},\n\nCảm ơn bạn đã ứng tuyển vị trí {vi_tri} tại {ten_cong_ty}.\n\nTrân trọng,\n{nguoi_gui}'],
    ['Mời phỏng vấn', 'Mời phỏng vấn vị trí {vi_tri} tại {ten_cong_ty}', 'Chào {ten_ung_vien},\n\n{ten_cong_ty} mời bạn phỏng vấn vị trí {vi_tri} vào {thoi_gian_phong_van} ({hinh_thuc_phong_van}) tại {dia_diem_phong_van}.\n\nTrân trọng,\n{nguoi_gui}'],
    ['Đề nghị nhận việc', 'Thư mời nhận việc vị trí {vi_tri} tại {ten_cong_ty}', 'Chào {ten_ung_vien},\n\nChúc mừng bạn! {ten_cong_ty} gửi thư mời nhận việc vị trí {vi_tri}.\n\nTrân trọng,\n{nguoi_gui}'],
    ['Từ chối sau sàng lọc', 'Phản hồi hồ sơ ứng tuyển vị trí {vi_tri}', 'Chào {ten_ung_vien},\n\nCảm ơn bạn đã quan tâm vị trí {vi_tri} tại {ten_cong_ty}. Rất tiếc hồ sơ chưa phù hợp lần này.\n\nTrân trọng,\n{nguoi_gui}'],
    ['Từ chối sau phỏng vấn', 'Kết quả phỏng vấn vị trí {vi_tri} tại {ten_cong_ty}', 'Chào {ten_ung_vien},\n\nCảm ơn bạn đã phỏng vấn vị trí {vi_tri} tại {ten_cong_ty}. Chúng tôi chọn ứng viên phù hợp hơn đợt này.\n\nTrân trọng,\n{nguoi_gui}'],
  ];
  templates.forEach(([tName, subj, body], idx) => {
    stmts.push(db.prepare('INSERT INTO email_templates (workspace_id, name, subject, body, position, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(workspaceId, tName, subj, body, idx, now, now));
  });
  await db.batch(stmts);
}


export async function getSettings(access: Access) {
  const s = await orgRepo.getSettings(access.db, access.workspaceId);
  if (!s) throw new BusinessError(404, 'Không tìm thấy cài đặt doanh nghiệp.');
  return s;
}

export async function updateSettings(access: Access, parse: () => UpdateSettingsInput) {
  requirePermission(access, 'settings.manage');
  const input = parse();
  const current = await getSettings(access);
  const careersSlug = input.careersSlug ?? current.careersSlug;
  if (input.careersSlug && (await orgRepo.isCareersSlugTaken(access.db, careersSlug, access.workspaceId))) {
    throw new BusinessError(409, 'Mã trang tuyển dụng này đã có doanh nghiệp khác dùng.');
  }
  await orgRepo.updateSettings(access.db, access.workspaceId, {
    contactEmail: input.contactEmail !== undefined ? input.contactEmail : current.contactEmail,
    careersSlug,
    careersEnabled: input.careersEnabled !== undefined ? input.careersEnabled : current.careersEnabled,
    careersIntro: input.careersIntro !== undefined ? input.careersIntro : current.careersIntro,
  });
  return getSettings(access);
}

export async function listDefaultCriteria(access: Access) {
  return { items: await orgRepo.listDefaultCriteria(access.db, access.workspaceId) };
}

export async function replaceDefaultCriteria(access: Access, parse: () => DefaultCriteriaInput) {
  requirePermission(access, 'settings.manage');
  const { items } = parse();
  await orgRepo.replaceDefaultCriteria(access.db, access.workspaceId, items);
  return listDefaultCriteria(access);
}

export async function listDepartments(access: Access) {
  return { items: await orgRepo.listDepartments(access.db, access.workspaceId) };
}

export async function createDepartment(access: Access, parse: () => DepartmentInput) {
  requirePermission(access, 'settings.manage');
  const { name, color } = parse();
  if (await orgRepo.departmentNameTaken(access.db, access.workspaceId, name, 0)) {
    throw new BusinessError(409, 'Đã có phòng ban tên này.');
  }
  const id = await orgRepo.insertDepartment(access.db, access.workspaceId, name, color, new Date().toISOString());
  const item = await orgRepo.findDepartment(access.db, access.workspaceId, id);
  return item!;
}

export async function updateDepartment(access: Access, rawId: string, parse: () => DepartmentInput) {
  requirePermission(access, 'settings.manage');
  const id = parseId(rawId, 'Không tìm thấy phòng ban này.');
  const { name, color } = parse();
  if (await orgRepo.departmentNameTaken(access.db, access.workspaceId, name, id)) {
    throw new BusinessError(409, 'Đã có phòng ban tên này.');
  }
  if (!(await orgRepo.updateDepartment(access.db, access.workspaceId, id, name, color))) {
    throw new BusinessError(404, 'Không tìm thấy phòng ban này.');
  }
  return (await orgRepo.findDepartment(access.db, access.workspaceId, id))!;
}

export async function deleteDepartment(access: Access, rawId: string) {
  requirePermission(access, 'settings.manage');
  const id = parseId(rawId, 'Không tìm thấy phòng ban này.');
  const existing = await orgRepo.findDepartment(access.db, access.workspaceId, id);
  if (!existing) throw new BusinessError(404, 'Không tìm thấy phòng ban này.');
  if (await orgRepo.isDepartmentInUse(access.db, id)) {
    throw new BusinessError(409, 'Phòng ban đang được dùng trong tin tuyển dụng hoặc hồ sơ nhân sự.');
  }
  await orgRepo.deleteDepartment(access.db, access.workspaceId, id);
}

export async function listEmailTemplates(access: Access) {
  requirePermission(access, 'email.manage');
  return { items: await orgRepo.listEmailTemplates(access.db, access.workspaceId) };
}

export async function createEmailTemplate(access: Access, parse: () => EmailTemplateInput) {
  requirePermission(access, 'email.manage');
  const input = parse();
  const now = new Date().toISOString();
  const id = await orgRepo.insertEmailTemplate(access.db, access.workspaceId, { ...input, now });
  const items = await orgRepo.listEmailTemplates(access.db, access.workspaceId);
  return items.find((t) => t.id === id) ?? items[0];
}

export async function updateEmailTemplate(access: Access, rawId: string, parse: () => EmailTemplateInput) {
  requirePermission(access, 'email.manage');
  const id = parseId(rawId, 'Không tìm thấy mẫu email này.');
  const input = parse();
  if (!(await orgRepo.updateEmailTemplate(access.db, access.workspaceId, id, { ...input, now: new Date().toISOString() }))) {
    throw new BusinessError(404, 'Không tìm thấy mẫu email này.');
  }
  const items = await orgRepo.listEmailTemplates(access.db, access.workspaceId);
  return items.find((t) => t.id === id)!;
}

export async function deleteEmailTemplate(access: Access, rawId: string) {
  requirePermission(access, 'email.manage');
  const id = parseId(rawId, 'Không tìm thấy mẫu email này.');
  if (!(await orgRepo.deleteEmailTemplate(access.db, access.workspaceId, id))) {
    throw new BusinessError(404, 'Không tìm thấy mẫu email này.');
  }
}
