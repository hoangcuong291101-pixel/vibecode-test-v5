import { BusinessError } from '../../core/errors';
import { hrCan as can } from '../../core/helpers/hr-roles';
import { parseId } from '../../core/helpers/validation';
import type { Access } from "../team-workspace/index";
import * as jobsRepo from './jobs.repo';
import * as orgRepo from './org.repo';
import { findMembership } from "../team-workspace/index";
import { toVnDate } from "./vn-time";
import { assertJobVisible } from './access.service';
import type { JobBodyInput, JobMembersInput, JobStatusInput } from "./jobs.schema";

const NOT_FOUND = 'Không tìm thấy tin tuyển dụng này.';

export async function listJobs(
  access: Access,
  filters: { status?: string; departmentId?: string; q?: string },
) {
  const viewerUserId = can(access.role, 'job.view_all') ? null : access.userId;
  const deptId = filters.departmentId ? Number(filters.departmentId) || undefined : undefined;
  return jobsRepo.listJobs(access.db, access.workspaceId, {
    status: filters.status,
    departmentId: deptId,
    q: filters.q?.trim() || undefined,
    viewerUserId,
  });
}

export async function getJob(access: Access, rawId: string) {
  const id = parseId(rawId, NOT_FOUND);
  await assertJobVisible(access, id);
  const detail = await jobsRepo.findJobDetail(access.db, access.workspaceId, id);
  if (!detail) throw new BusinessError(404, NOT_FOUND);
  return detail;
}

async function assertValidJobRefs(access: Access, departmentId: number, ownerId: number, memberIds: number[]) {
  const dept = await orgRepo.findDepartment(access.db, access.workspaceId, departmentId);
  if (!dept) throw new BusinessError(400, 'Phòng ban không thuộc doanh nghiệp này.');
  const ownerRole = await findMembership(access.db, access.workspaceId, ownerId);
  if (!ownerRole || (ownerRole as string) === 'interviewer') {
    throw new BusinessError(400, 'Người phụ trách phải là Quản trị hoặc Tuyển dụng.');
  }
  for (const uid of memberIds) {
    const r = await findMembership(access.db, access.workspaceId, uid);
    if (!r) throw new BusinessError(400, 'Thành viên nhóm tuyển không thuộc doanh nghiệp này.');
  }
}

export async function createJob(access: Access, parse: () => JobBodyInput) {
  if (!can(access.role, 'job.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được tạo tin.');
  }
  const input = parse();
  const status = input.status ?? 'draft';
  if (status === 'open' && input.deadline && input.deadline < toVnDate()) {
    throw new BusinessError(400, 'Hạn nộp phải từ hôm nay trở đi.');
  }
  await assertValidJobRefs(access, input.departmentId, input.ownerId, input.memberIds);
  let criteria = input.criteria;
  if (!criteria) {
    const defs = await orgRepo.listDefaultCriteria(access.db, access.workspaceId);
    criteria = defs.map((c) => c.label);
  }
  const id = await jobsRepo.insertJob(access.db, access.workspaceId, {
    title: input.title,
    departmentId: input.departmentId,
    location: input.location,
    employmentType: input.employmentType,
    headcount: input.headcount,
    salaryMin: input.salaryMin ?? null,
    salaryMax: input.salaryMax ?? null,
    salaryVisible: input.salaryVisible,
    description: input.description,
    requirements: input.requirements,
    benefits: input.benefits,
    deadline: input.deadline ?? null,
    ownerId: input.ownerId,
    status,
    now: new Date().toISOString(),
    criteria,
    memberIds: input.memberIds,
  });
  return (await jobsRepo.findJobDetail(access.db, access.workspaceId, id))!;
}

export async function updateJob(access: Access, rawId: string, parse: () => JobBodyInput) {
  if (!can(access.role, 'job.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được sửa tin.');
  }
  const id = parseId(rawId, NOT_FOUND);
  const existing = await jobsRepo.findJobDetail(access.db, access.workspaceId, id);
  if (!existing) throw new BusinessError(404, NOT_FOUND);
  const input = parse();
  if (existing.status === 'open' && input.deadline && input.deadline < toVnDate()) {
    throw new BusinessError(400, 'Hạn nộp phải từ hôm nay trở đi.');
  }
  await assertValidJobRefs(access, input.departmentId, input.ownerId, input.memberIds);
  await jobsRepo.updateJob(access.db, access.workspaceId, id, {
    title: input.title,
    departmentId: input.departmentId,
    location: input.location,
    employmentType: input.employmentType,
    headcount: input.headcount,
    salaryMin: input.salaryMin ?? null,
    salaryMax: input.salaryMax ?? null,
    salaryVisible: input.salaryVisible,
    description: input.description,
    requirements: input.requirements,
    benefits: input.benefits,
    deadline: input.deadline ?? null,
    ownerId: input.ownerId,
    now: new Date().toISOString(),
    criteria: input.criteria,
    memberIds: input.memberIds,
  });
  return (await jobsRepo.findJobDetail(access.db, access.workspaceId, id))!;
}

export async function changeJobStatus(access: Access, rawId: string, parse: () => JobStatusInput) {
  if (!can(access.role, 'job.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được đổi trạng thái tin.');
  }
  const id = parseId(rawId, NOT_FOUND);
  const existing = await jobsRepo.findJobDetail(access.db, access.workspaceId, id);
  if (!existing) throw new BusinessError(404, NOT_FOUND);
  const { status } = parse();
  if (status === 'open' && existing.deadline && existing.deadline < toVnDate()) {
    throw new BusinessError(400, 'Hạn nộp phải từ hôm nay trở đi.');
  }
  await jobsRepo.updateJobStatus(access.db, access.workspaceId, id, status, new Date().toISOString());
  return (await jobsRepo.findJobDetail(access.db, access.workspaceId, id))!;
}

export async function updateJobMembers(access: Access, rawId: string, parse: () => JobMembersInput) {
  if (!can(access.role, 'job.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được sửa nhóm tuyển.');
  }
  const id = parseId(rawId, NOT_FOUND);
  const existing = await jobsRepo.findJobDetail(access.db, access.workspaceId, id);
  if (!existing) throw new BusinessError(404, NOT_FOUND);
  const { userIds } = parse();
  for (const uid of userIds) {
    const r = await findMembership(access.db, access.workspaceId, uid);
    if (!r) throw new BusinessError(400, 'Thành viên không thuộc doanh nghiệp này.');
  }
  await jobsRepo.replaceJobMembers(access.db, id, userIds);
  return (await jobsRepo.findJobDetail(access.db, access.workspaceId, id))!;
}

export async function deleteJob(access: Access, rawId: string) {
  if (!can(access.role, 'job.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được xoá tin.');
  }
  const id = parseId(rawId, NOT_FOUND);
  const existing = await jobsRepo.findJobDetail(access.db, access.workspaceId, id);
  if (!existing) throw new BusinessError(404, NOT_FOUND);
  if (await jobsRepo.hasApplications(access.db, id)) {
    throw new BusinessError(409, 'Không xoá được tin đã có hồ sơ ứng tuyển.');
  }
  await jobsRepo.deleteJob(access.db, access.workspaceId, id);
}
