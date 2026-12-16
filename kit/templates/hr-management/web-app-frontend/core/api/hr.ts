import { hrChangeMemberRoleSchema } from 'backend/contract';
import { request, requestJson, toQuery } from './client';
import type { Member } from './types';
import type { Role } from '../hr-roles';

export type TintColor = 'gray' | 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'blue' | 'purple';

export type WorkspaceSettings = {
  contactEmail: string | null;
  careersSlug: string;
  careersEnabled: boolean;
  careersIntro: string;
};

export type Department = { id: number; name: string; color: TintColor; createdAt: string };
export type EmailTemplate = { id: number; name: string; subject: string; body: string; position: number };
export type LabelItem = { id: number; name: string; color: TintColor; usage: number };
export type InviteCode = { id: number; code: string; role: Exclude<Role, 'owner'>; expiresAt: string; createdAt: string };
export type Stage = { key: string; label: string; kind: 'open' | 'won'; position: number };

export type JobListItem = {
  id: number;
  title: string;
  departmentId: number;
  departmentName: string;
  departmentColor: TintColor;
  location: string;
  employmentType: string;
  headcount: number;
  hiredCount: number;
  activeCount: number;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryVisible: boolean;
  deadline: string | null;
  ownerId: number;
  ownerName: string;
  status: 'draft' | 'open' | 'paused' | 'closed';
  createdAt: string;
};

export type JobDetail = JobListItem & {
  description: string;
  requirements: string;
  benefits: string;
  publishedAt: string | null;
  closedAt: string | null;
  criteria: { id: number; label: string; position: number }[];
  members: { userId: number; displayName: string; role: string }[];
  stageCounts: Record<string, number>;
};

export type KanbanCard = {
  id: number;
  candidateId: number;
  candidateName: string;
  email: string | null;
  location: string | null;
  jobId: number;
  jobTitle: string;
  department: { name: string; color: TintColor };
  stageKey: string;
  position: number;
  status: 'active' | 'rejected';
  rejectReason: string | null;
  rejectedAt: string | null;
  wonAt: string | null;
  appliedAt: string;
  stageChangedAt: string;
  isNew: boolean;
  canMove: boolean;
  source: string;
};

export type FileInfo = {
  id: number;
  url: string;
  title: string | null;
  contentType: string;
  sizeBytes: number;
  originalName: string;
  uploadedBy: number | null;
  uploadedByName?: string | null;
  createdAt: string;
};

export type ActivityItem = {
  id: number;
  candidateId: number;
  candidateName?: string;
  applicationId: number | null;
  kind: 'note' | 'call' | 'email' | 'system';
  content: string;
  actorId: number | null;
  actorName: string | null;
  createdAt: string;
};

export type InterviewItem = {
  id: number;
  applicationId: number;
  candidateId: number;
  candidateName: string;
  jobId: number;
  jobTitle: string;
  title: string;
  scheduledAt: string;
  durationMinutes: number;
  format: 'in_person' | 'video' | 'phone';
  locationOrLink: string | null;
  notes: string | null;
  status: 'scheduled' | 'cancelled';
  interviewers: { userId: number; displayName: string; submitted: boolean }[];
  submittedCount: number;
  totalInterviewers: number;
  isInvited: boolean;
};

export type TaskItem = {
  id: number;
  title: string;
  candidateId: number | null;
  candidateName?: string | null;
  interviewId: number | null;
  kind: 'manual' | 'scorecard';
  assigneeId: number;
  assigneeName: string;
  dueDate: string | null;
  done: number;
  doneAt: string | null;
};

export type EmployeeItem = {
  id: number;
  fullName: string;
  email: string | null;
  phone: string | null;
  dateOfBirth: string | null;
  gender: string | null;
  address: string | null;
  idNumber: string | null;
  departmentId: number;
  departmentName: string;
  departmentColor: TintColor;
  title: string;
  workLocation: string | null;
  startDate: string;
  contractType: string;
  contractEndDate: string | null;
  status: 'active' | 'probation' | 'left';
  leftDate: string | null;
  baseSalary: number | null;
  applicationId: number | null;
  candidateId: number | null;
  createdAt: string;
  files?: FileInfo[];
};

const wsOpt = (workspaceId: number) => ({ workspaceId });

export const hrApi = {
  // Org & settings
  getSettings: (ws: number) => request<WorkspaceSettings>('GET', '/settings', undefined, wsOpt(ws)),
  updateSettings: (ws: number, body: Partial<WorkspaceSettings>) =>
    request<WorkspaceSettings>('PATCH', '/settings', body, wsOpt(ws)),
  listDefaultCriteria: (ws: number) => request<{ items: { id: number; label: string; position: number }[] }>('GET', '/default-criteria', undefined, wsOpt(ws)),
  replaceDefaultCriteria: (ws: number, items: string[]) =>
    request<{ items: { id: number; label: string; position: number }[] }>('PUT', '/default-criteria', { items }, wsOpt(ws)),
  listDepartments: (ws: number) => request<{ items: Department[] }>('GET', '/departments', undefined, wsOpt(ws)),
  createDepartment: (ws: number, body: { name: string; color: TintColor }) =>
    request<Department>('POST', '/departments', body, wsOpt(ws)),
  updateDepartment: (ws: number, id: number, body: { name: string; color: TintColor }) =>
    request<Department>('PATCH', `/departments/${id}`, body, wsOpt(ws)),
  deleteDepartment: (ws: number, id: number) => request<{ ok: boolean }>('DELETE', `/departments/${id}`, undefined, wsOpt(ws)),

  // Email templates & labels
  listEmailTemplates: (ws: number) => request<{ items: EmailTemplate[] }>('GET', '/email-templates', undefined, wsOpt(ws)),
  createEmailTemplate: (ws: number, body: { name: string; subject: string; body: string }) =>
    request<EmailTemplate>('POST', '/email-templates', body, wsOpt(ws)),
  updateEmailTemplate: (ws: number, id: number, body: { name: string; subject: string; body: string }) =>
    request<EmailTemplate>('PATCH', `/email-templates/${id}`, body, wsOpt(ws)),
  deleteEmailTemplate: (ws: number, id: number) => request<{ ok: boolean }>('DELETE', `/email-templates/${id}`, undefined, wsOpt(ws)),
  listLabels: (ws: number) => request<{ items: LabelItem[] }>('GET', '/labels', undefined, wsOpt(ws)),
  createLabel: (ws: number, body: { name: string; color: TintColor }) => request<LabelItem>('POST', '/labels', body, wsOpt(ws)),
  updateLabel: (ws: number, id: number, body: { name: string; color: TintColor }) =>
    request<LabelItem>('PATCH', `/labels/${id}`, body, wsOpt(ws)),
  deleteLabel: (ws: number, id: number) => request<{ ok: boolean }>('DELETE', `/labels/${id}`, undefined, wsOpt(ws)),

  // Invite codes
  listInviteCodes: (ws: number) => request<{ items: InviteCode[] }>('GET', '/workspace/invite-codes', undefined, wsOpt(ws)),
  createInviteCode: (ws: number, role: Exclude<Role, 'owner'>) =>
    request<InviteCode>('POST', '/workspace/invite-codes', { role }, wsOpt(ws)),
  deleteInviteCode: (ws: number, id: number) => request<{ ok: boolean }>('DELETE', `/workspace/invite-codes/${id}`, undefined, wsOpt(ws)),
  inspectInvite: (code: string) =>
    request<{ workspaceId: number; workspaceName: string; role: Exclude<Role, 'owner'>; expiresAt: string }>('GET', `/invites/${encodeURIComponent(code)}`),
  joinInvite: (code: string) =>
    request<{ workspaceId: number; role: Role; alreadyMember: boolean }>('POST', `/invites/${encodeURIComponent(code)}/join`),

  // Jobs
  listJobs: (ws: number, params?: { status?: string; departmentId?: number; q?: string }) =>
    request<{ items: JobListItem[]; counts: Record<string, number> }>('GET', `/jobs${toQuery(params ?? {})}`, undefined, wsOpt(ws)),
  getJob: (ws: number, id: number) => request<JobDetail>('GET', `/jobs/${id}`, undefined, wsOpt(ws)),
  createJob: (ws: number, body: Record<string, unknown>) => request<JobDetail>('POST', '/jobs', body, wsOpt(ws)),
  updateJob: (ws: number, id: number, body: Record<string, unknown>) => request<JobDetail>('PATCH', `/jobs/${id}`, body, wsOpt(ws)),
  changeJobStatus: (ws: number, id: number, status: string) =>
    request<JobDetail>('POST', `/jobs/${id}/status`, { status }, wsOpt(ws)),
  updateJobMembers: (ws: number, id: number, userIds: number[]) =>
    request<JobDetail>('PUT', `/jobs/${id}/members`, { userIds }, wsOpt(ws)),
  deleteJob: (ws: number, id: number) => request<{ ok: boolean }>('DELETE', `/jobs/${id}`, undefined, wsOpt(ws)),

  // Pipeline & Candidates
  listStages: (ws: number) => request<{ items: Stage[] }>('GET', '/pipeline-stages', undefined, wsOpt(ws)),
  renameStage: (ws: number, key: string, label: string) => request<Stage>('PATCH', `/pipeline-stages/${key}`, { label }, wsOpt(ws)),
  getBoard: (ws: number, params?: { jobId?: number; q?: string; mine?: string; source?: string; label?: number; status?: string }) =>
    request<{ columns: { stage: Stage; count: number; items: KanbanCard[]; hasMore: boolean }[]; rejectedCount: number }>(
      'GET',
      `/applications/board${toQuery(params ?? {})}`,
      undefined,
      wsOpt(ws),
    ),
  listApplications: (ws: number, params?: Record<string, string | number | undefined>) =>
    request<{ items: Record<string, unknown>[]; total: number; page: number; pageSize: number }>(
      'GET',
      `/applications${toQuery(params ?? {})}`,
      undefined,
      wsOpt(ws),
    ),
  moveApplication: (ws: number, id: number, stage: string, index: number) =>
    request<{ item: KanbanCard }>('POST', `/applications/${id}/move`, { stage, index }, wsOpt(ws)),
  rejectApplication: (ws: number, id: number, reason: string) =>
    request<{ item: KanbanCard }>('POST', `/applications/${id}/reject`, { reason }, wsOpt(ws)),
  restoreApplication: (ws: number, id: number) =>
    request<{ item: KanbanCard }>('POST', `/applications/${id}/restore`, undefined, wsOpt(ws)),
  createCandidate: (ws: number, body: Record<string, unknown>) =>
    request<{ candidateId: number; applicationId: number }>('POST', '/candidates', body, wsOpt(ws)),
  getCandidate: (ws: number, id: number) => request<Record<string, unknown>>('GET', `/candidates/${id}`, undefined, wsOpt(ws)),
  updateCandidate: (ws: number, id: number, body: Record<string, unknown>) =>
    request<Record<string, unknown>>('PATCH', `/candidates/${id}`, body, wsOpt(ws)),
  deleteCandidate: (ws: number, id: number) => request<{ ok: boolean }>('DELETE', `/candidates/${id}`, undefined, wsOpt(ws)),
  setCandidateLabels: (ws: number, id: number, labelIds: number[]) =>
    request<{ ok: boolean }>('PUT', `/candidates/${id}/labels`, { labelIds }, wsOpt(ws)),
  addApplication: (ws: number, candidateId: number, jobId: number) =>
    request<{ applicationId: number }>('POST', `/candidates/${candidateId}/applications`, { jobId }, wsOpt(ws)),
  listCandidateActivities: (ws: number, candidateId: number) =>
    request<{ items: ActivityItem[] }>('GET', `/candidates/${candidateId}/activities`, undefined, wsOpt(ws)),
  createCandidateActivity: (ws: number, candidateId: number, body: { kind: 'note' | 'call' | 'email'; content: string; applicationId?: number | null }) =>
    request<ActivityItem>('POST', `/candidates/${candidateId}/activities`, body, wsOpt(ws)),
  listRecentActivities: (ws: number) => request<{ items: ActivityItem[] }>('GET', '/activities/recent', undefined, wsOpt(ws)),
  deleteFile: (ws: number, fileId: number) => request<{ ok: boolean }>('DELETE', `/documents/${fileId}`, undefined, wsOpt(ws)),

  // Interviews, Scorecards & Tasks
  listInterviews: (ws: number, params?: { from?: string; to?: string; mine?: string }) =>
    request<{ items: InterviewItem[] }>('GET', `/interviews${toQuery(params ?? {})}`, undefined, wsOpt(ws)),
  createInterview: (ws: number, body: Record<string, unknown>) =>
    request<{ id: number; conflicts: string[] }>('POST', '/interviews', body, wsOpt(ws)),
  updateInterview: (ws: number, id: number, body: Record<string, unknown>) =>
    request<{ id: number; conflicts: string[] }>('PATCH', `/interviews/${id}`, body, wsOpt(ws)),
  cancelInterview: (ws: number, id: number) => request<{ ok: boolean }>('POST', `/interviews/${id}/cancel`, undefined, wsOpt(ws)),
  getCandidateScorecards: (ws: number, candidateId: number) =>
    request<{ items: Record<string, unknown>[] }>('GET', `/candidates/${candidateId}/scorecards`, undefined, wsOpt(ws)),
  submitScorecard: (ws: number, interviewId: number, body: Record<string, unknown>) =>
    request<{ id: number }>('PUT', `/interviews/${interviewId}/scorecard`, body, wsOpt(ws)),
  listMyTasks: (ws: number, scope?: 'all') =>
    request<{ items: TaskItem[] }>('GET', `/my-tasks${scope ? '?scope=all' : ''}`, undefined, wsOpt(ws)),
  listCandidateTasks: (ws: number, candidateId: number) =>
    request<{ items: TaskItem[] }>('GET', `/candidates/${candidateId}/tasks`, undefined, wsOpt(ws)),
  createTask: (ws: number, body: Record<string, unknown>) => request<{ id: number }>('POST', '/tasks', body, wsOpt(ws)),
  updateTask: (ws: number, id: number, body: Record<string, unknown>) =>
    request<{ ok: boolean }>('PATCH', `/tasks/${id}`, body, wsOpt(ws)),
  deleteTask: (ws: number, id: number) => request<{ ok: boolean }>('DELETE', `/tasks/${id}`, undefined, wsOpt(ws)),

  // Reports, Search, Employees
  getOverview: (ws: number) => request<Record<string, unknown>>('GET', '/reports/overview', undefined, wsOpt(ws)),
  quickSearch: (ws: number, q: string) =>
    request<{ candidates: { id: number; name: string; sub: string | null }[]; employees: { id: number; name: string; sub: string | null }[]; jobs: { id: number; name: string; sub: string | null }[] }>(
      'GET',
      `/search?q=${encodeURIComponent(q)}`,
      undefined,
      wsOpt(ws),
    ),
  listEmployees: (ws: number, params?: Record<string, string | number | undefined>) =>
    request<{ items: EmployeeItem[]; total: number; page: number; pageSize: number }>('GET', `/employees${toQuery(params ?? {})}`, undefined, wsOpt(ws)),
  getEmployee: (ws: number, id: number) => request<EmployeeItem>('GET', `/employees/${id}`, undefined, wsOpt(ws)),
  createEmployee: (ws: number, body: Record<string, unknown>) => request<EmployeeItem>('POST', '/employees', body, wsOpt(ws)),
  updateEmployee: (ws: number, id: number, body: Record<string, unknown>) =>
    request<EmployeeItem>('PATCH', `/employees/${id}`, body, wsOpt(ws)),
  deleteEmployee: (ws: number, id: number) => request<{ ok: boolean }>('DELETE', `/employees/${id}`, undefined, wsOpt(ws)),
  convertToEmployee: (ws: number, appId: number, body: Record<string, unknown>) =>
    request<{ employeeId: number }>('POST', `/applications/${appId}/convert`, body, wsOpt(ws)),

  // Public careers
  getPublicCareers: (slug: string) =>
    request<{ company: { name: string; slug: string; intro: string; contactEmail: string | null }; items: Record<string, unknown>[] }>(
      'GET',
      `/public/careers/${encodeURIComponent(slug)}`,
    ),
  getPublicJob: (slug: string, jobId: number) =>
    request<{ company: { name: string; slug: string; contactEmail: string | null }; job: Record<string, unknown> }>(
      'GET',
      `/public/careers/${encodeURIComponent(slug)}/jobs/${jobId}`,
    ),
};

export async function submitPublicCareerApply(slug: string, jobId: number, form: FormData): Promise<void> {
  const res = await fetch(`/api/public/careers/${encodeURIComponent(slug)}/jobs/${jobId}/apply`, {
    method: 'POST',
    body: form,
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string };
  if (!res.ok) throw new Error(data.error ?? 'Không gửi được hồ sơ.');
}

export async function uploadWorkspaceFile(
  ws: number,
  url: string,
  file: File,
  extraFields: Record<string, string> = {},
): Promise<FileInfo> {
  const form = new FormData();
  form.set('file', file);
  for (const [k, v] of Object.entries(extraFields)) {
    form.set(k, v);
  }
  const res = await fetch(`/api${url}`, {
    method: 'POST',
    headers: { 'x-workspace-id': String(ws) },
    body: form,
    credentials: 'same-origin',
  });
  const data = (await res.json().catch(() => ({}))) as FileInfo & { error?: string };
  if (!res.ok) throw new Error(data.error ?? 'Không tải được tệp lên.');
  return data;
}

// HR roles (owner/admin/recruiter/interviewer) replace the shared team roles for member changes.
export const changeMemberRole = (workspaceId: number, userId: number, role: Exclude<Role, 'owner'>) =>
  requestJson<Member>('PATCH', `/workspace/members/${userId}`, hrChangeMemberRoleSchema, { role }, { workspaceId });
