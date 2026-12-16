import { BusinessError } from '../../core/errors';
import { hrCan as can } from '../../core/helpers/hr-roles';
import { parseId } from '../../core/helpers/validation';
import type { Access } from "../team-workspace/index";
import { buildCsv } from "../recruiting/index";
import { formatVnDate } from "../recruiting/index";
import { logSystem } from "../recruiting/index";
import { findDepartment } from "../recruiting/index";
import { copyFileToEmployee, listByOwner, readDocumentUpload, removeFiles, storeDocument } from "../document-upload/index";
import type { ConvertToEmployeeInput, EmployeeBodyInput } from "./employees.schema";

const NOT_FOUND = 'Không tìm thấy nhân sự này.';

type EmployeeRow = {
  id: number;
  full_name: string;
  email: string | null;
  phone: string | null;
  date_of_birth: string | null;
  gender: string | null;
  address: string | null;
  id_number: string | null;
  department_id: number;
  department_name: string;
  department_color: string;
  title: string;
  work_location: string | null;
  start_date: string;
  contract_type: string;
  contract_end_date: string | null;
  status: string;
  left_date: string | null;
  base_salary: number | null;
  application_id: number | null;
  candidate_id?: number | null;
  created_at: string;
};

function mapEmployee(r: EmployeeRow, includeSensitive: boolean) {
  return {
    id: r.id,
    fullName: r.full_name,
    email: r.email,
    phone: r.phone,
    dateOfBirth: includeSensitive ? r.date_of_birth : null,
    gender: r.gender,
    address: r.address,
    idNumber: includeSensitive ? r.id_number : null,
    departmentId: r.department_id,
    departmentName: r.department_name,
    departmentColor: r.department_color,
    title: r.title,
    workLocation: r.work_location,
    startDate: r.start_date,
    contractType: r.contract_type,
    contractEndDate: r.contract_end_date,
    status: r.status,
    leftDate: r.left_date,
    baseSalary: includeSensitive ? r.base_salary : null,
    applicationId: r.application_id,
    candidateId: r.candidate_id ?? null,
    createdAt: r.created_at,
  };
}

export async function listEmployees(
  access: Access,
  query: { departmentId?: string; status?: string; contractType?: string; q?: string; page?: string },
) {
  if (!can(access.role, 'employee.view_basic')) {
    throw new BusinessError(403, 'Bạn không có quyền xem danh sách nhân sự.');
  }
  const where: string[] = ['e.workspace_id = ?'];
  const params: (string | number)[] = [access.workspaceId];

  if (query.departmentId) {
    where.push('e.department_id = ?');
    params.push(Number(query.departmentId));
  }
  if (query.status && query.status !== 'all') {
    where.push('e.status = ?');
    params.push(query.status);
  }
  if (query.contractType && query.contractType !== 'all') {
    where.push('e.contract_type = ?');
    params.push(query.contractType);
  }
  if (query.q?.trim()) {
    const like = `%${query.q.trim()}%`;
    where.push('(e.full_name LIKE ? OR e.title LIKE ? OR e.email LIKE ?)');
    params.push(like, like, like);
  }

  const totalRow = await access.db
    .prepare(`SELECT COUNT(*) AS cnt FROM employees e WHERE ${where.join(' AND ')}`)
    .bind(...params)
    .first<{ cnt: number }>();

  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = 20;
  const offset = (page - 1) * pageSize;

  const { results } = await access.db
    .prepare(
      `SELECT e.*, d.name AS department_name, d.color AS department_color
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE ${where.join(' AND ')}
       ORDER BY CASE e.status WHEN 'active' THEN 0 WHEN 'probation' THEN 1 ELSE 2 END, e.full_name COLLATE NOCASE
       LIMIT ? OFFSET ?`,
    )
    .bind(...params, pageSize, offset)
    .all<EmployeeRow>();

  const sensitive = can(access.role, 'employee.view_sensitive');
  return {
    items: results.map((r) => mapEmployee(r, sensitive)),
    total: totalRow?.cnt ?? 0,
    page,
    pageSize,
  };
}

export async function getEmployee(access: Access, rawId: string) {
  if (!can(access.role, 'employee.view_basic')) {
    throw new BusinessError(403, 'Bạn không có quyền xem hồ sơ nhân sự.');
  }
  const id = parseId(rawId, NOT_FOUND);
  const row = await access.db
    .prepare(
      `SELECT e.*, d.name AS department_name, d.color AS department_color, a.candidate_id
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       LEFT JOIN applications a ON a.id = e.application_id
       WHERE e.workspace_id = ? AND e.id = ?`,
    )
    .bind(access.workspaceId, id)
    .first<EmployeeRow>();
  if (!row) throw new BusinessError(404, NOT_FOUND);

  const files = await listByOwner(access.db, access.workspaceId, 'employee', id);
  const sensitive = can(access.role, 'employee.view_sensitive');
  return { ...mapEmployee(row, sensitive), files };
}

export async function createEmployee(access: Access, parse: () => EmployeeBodyInput) {
  if (!can(access.role, 'employee.manage')) {
    throw new BusinessError(403, 'Chỉ Quản trị được thêm nhân sự.');
  }
  const input = parse();
  const dept = await findDepartment(access.db, access.workspaceId, input.departmentId);
  if (!dept) throw new BusinessError(400, 'Phòng ban không thuộc doanh nghiệp này.');
  const now = new Date().toISOString();

  const res = await access.db
    .prepare(
      `INSERT INTO employees (workspace_id, full_name, email, phone, date_of_birth, gender, address, id_number, department_id, title, work_location, start_date, contract_type, contract_end_date, status, left_date, base_salary, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      access.workspaceId,
      input.fullName,
      input.email ?? null,
      input.phone ?? null,
      input.dateOfBirth ?? null,
      input.gender ?? null,
      input.address ?? null,
      input.idNumber ?? null,
      input.departmentId,
      input.title,
      input.workLocation ?? null,
      input.startDate,
      input.contractType,
      input.contractEndDate ?? null,
      input.status,
      input.status === 'left' ? input.leftDate ?? null : null,
      input.baseSalary ?? null,
      now,
      now,
    )
    .run();
  return getEmployee(access, String(res.meta.last_row_id));
}

export async function updateEmployee(access: Access, rawId: string, parse: () => EmployeeBodyInput) {
  if (!can(access.role, 'employee.manage')) {
    throw new BusinessError(403, 'Chỉ Quản trị được sửa hồ sơ nhân sự.');
  }
  const id = parseId(rawId, NOT_FOUND);
  const input = parse();
  const dept = await findDepartment(access.db, access.workspaceId, input.departmentId);
  if (!dept) throw new BusinessError(400, 'Phòng ban không thuộc doanh nghiệp này.');
  const res = await access.db
    .prepare(
      `UPDATE employees
       SET full_name = ?, email = ?, phone = ?, date_of_birth = ?, gender = ?, address = ?, id_number = ?,
           department_id = ?, title = ?, work_location = ?, start_date = ?, contract_type = ?, contract_end_date = ?,
           status = ?, left_date = ?, base_salary = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
    )
    .bind(
      input.fullName,
      input.email ?? null,
      input.phone ?? null,
      input.dateOfBirth ?? null,
      input.gender ?? null,
      input.address ?? null,
      input.idNumber ?? null,
      input.departmentId,
      input.title,
      input.workLocation ?? null,
      input.startDate,
      input.contractType,
      input.contractEndDate ?? null,
      input.status,
      input.status === 'left' ? input.leftDate ?? null : null,
      input.baseSalary ?? null,
      new Date().toISOString(),
      access.workspaceId,
      id,
    )
    .run();
  if (res.meta.changes === 0) throw new BusinessError(404, NOT_FOUND);
  return getEmployee(access, String(id));
}

export async function deleteEmployee(access: Access, rawId: string) {
  if (!can(access.role, 'employee.manage')) {
    throw new BusinessError(403, 'Chỉ Quản trị được xoá nhân sự.');
  }
  const id = parseId(rawId, NOT_FOUND);
  const files = await access.db
    .prepare("SELECT * FROM documents WHERE workspace_id = ? AND owner_type = 'employee' AND owner_id = ?")
    .bind(access.workspaceId, id)
    .all<{
      id: number;
      r2_key: string;
      owner_type: 'employee';
      owner_id: number | null;
      workspace_id: number | null;
      title: string | null;
      uploaded_by: number | null;
      content_type: string;
      size_bytes: number;
      original_name: string;
      created_at: string;
    }>();

  const res = await access.db
    .prepare('DELETE FROM employees WHERE workspace_id = ? AND id = ?')
    .bind(access.workspaceId, id)
    .run();
  if (res.meta.changes === 0) throw new BusinessError(404, NOT_FOUND);

  if (files.results.length > 0) {
    await removeFiles(
      access.db,
      access.files,
      files.results.map((r) => ({
        id: r.id,
        r2Key: r.r2_key,
        ownerType: r.owner_type,
        ownerId: r.owner_id,
        workspaceId: r.workspace_id,
        title: r.title,
        uploadedBy: r.uploaded_by,
        contentType: r.content_type,
        sizeBytes: r.size_bytes,
        originalName: r.original_name,
        createdAt: r.created_at,
      })),
    );
  }
}

export async function uploadEmployeeFile(
  access: Access,
  rawId: string,
  request: Request,
  parseBody: () => Promise<Record<string, string | File | (string | File)[]>>,
) {
  if (!can(access.role, 'employee.manage')) {
    throw new BusinessError(403, 'Chỉ Quản trị được tải tài liệu nhân sự.');
  }
  const id = parseId(rawId, NOT_FOUND);
  const emp = await access.db
    .prepare('SELECT id FROM employees WHERE workspace_id = ? AND id = ?')
    .bind(access.workspaceId, id)
    .first();
  if (!emp) throw new BusinessError(404, NOT_FOUND);

  const up = await readDocumentUpload(request, parseBody, 'employee');
  const title = up.fields.title?.trim() || up.originalName;
  return storeDocument(access.db, access.files, {
    workspaceId: access.workspaceId,
    ownerType: 'employee',
    ownerId: id,
    title,
    uploadedBy: access.userId,
    bytes: up.bytes,
    contentType: up.contentType,
    originalName: up.originalName,
  });
}

export async function convertApplicationToEmployee(access: Access, rawAppId: string, parse: () => ConvertToEmployeeInput) {
  if (!can(access.role, 'candidate.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được chuyển ứng viên thành nhân sự.');
  }
  const appId = parseId(rawAppId, 'Không tìm thấy hồ sơ ứng tuyển này.');
  const app = await access.db
    .prepare(
      `SELECT a.id, a.candidate_id, a.stage_key, a.status, a.employee_id,
              c.full_name, c.email, c.phone, c.primary_file_id
       FROM applications a
       JOIN candidates c ON c.id = a.candidate_id
       WHERE a.id = ? AND a.workspace_id = ?`,
    )
    .bind(appId, access.workspaceId)
    .first<{
      id: number;
      candidate_id: number;
      stage_key: string;
      status: string;
      employee_id: number | null;
      full_name: string;
      email: string | null;
      phone: string | null;
      primary_file_id: number | null;
    }>();
  if (!app) throw new BusinessError(404, 'Không tìm thấy hồ sơ ứng tuyển này.');
  if (app.employee_id !== null) {
    throw new BusinessError(409, 'Ứng viên này đã được chuyển thành nhân sự.');
  }
  if (app.status !== 'active' || app.stage_key !== 'hired') {
    throw new BusinessError(400, 'Chỉ chuyển được ứng viên đã ở vòng Nhận việc.');
  }

  const input = parse();
  const dept = await findDepartment(access.db, access.workspaceId, input.departmentId);
  if (!dept) throw new BusinessError(400, 'Phòng ban không thuộc doanh nghiệp này.');
  const now = new Date().toISOString();

  const res = await access.db
    .prepare(
      `INSERT INTO employees (workspace_id, full_name, email, phone, department_id, title, work_location, start_date, contract_type, status, application_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      access.workspaceId,
      app.full_name,
      app.email,
      app.phone,
      input.departmentId,
      input.title,
      input.workLocation ?? null,
      input.startDate,
      input.contractType,
      input.status,
      app.id,
      now,
      now,
    )
    .run();
  const employeeId = res.meta.last_row_id;

  await access.db
    .prepare('UPDATE applications SET employee_id = ?, updated_at = ? WHERE id = ?')
    .bind(employeeId, now, app.id)
    .run();

  if (input.copyCv && app.primary_file_id) {
    await copyFileToEmployee(access.db, access.files, app.primary_file_id, access.workspaceId, employeeId, access.userId);
  }

  await logSystem(access.db, access.workspaceId, app.candidate_id, app.id, 'Đã chuyển thành hồ sơ nhân sự.', access.userId, now);
  return { employeeId };
}

export async function exportEmployeesCsv(access: Access) {
  if (!can(access.role, 'export.employees')) {
    throw new BusinessError(403, 'Chỉ Quản trị được xuất CSV nhân sự.');
  }
  const { results } = await access.db
    .prepare(
      `SELECT e.full_name, e.email, e.phone, d.name AS department_name, e.title, e.work_location,
              e.start_date, e.contract_type, e.status, e.base_salary
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       WHERE e.workspace_id = ?
       ORDER BY e.full_name COLLATE NOCASE`,
    )
    .bind(access.workspaceId)
    .all<{
      full_name: string;
      email: string | null;
      phone: string | null;
      department_name: string;
      title: string;
      work_location: string | null;
      start_date: string;
      contract_type: string;
      status: string;
      base_salary: number | null;
    }>();

  const rows = results.map((r) => [
    r.full_name,
    r.email ?? '',
    r.phone ?? '',
    r.department_name,
    r.title,
    r.work_location ?? '',
    formatVnDate(r.start_date),
    r.contract_type,
    r.status,
    r.base_salary ?? '',
  ]);
  return buildCsv(['Họ tên', 'Email', 'Số điện thoại', 'Phòng ban', 'Chức danh', 'Nơi làm việc', 'Ngày vào làm', 'Loại hợp đồng', 'Trạng thái', 'Lương cơ bản'], rows);
}
