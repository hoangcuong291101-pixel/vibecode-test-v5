// HR roles and permissions of a workspace (template-owned). Registers the table with the shared
// workspace-roles helper so shared modules (team-workspace) and HR modules use the same `can()`.
import { BusinessError } from '../errors';
import { FORBIDDEN } from './validation';
import { can, configureWorkspaceRoles } from './workspace-roles';

export type HrRole = 'owner' | 'admin' | 'recruiter' | 'interviewer';

export const HR_ROLE_IDS: readonly HrRole[] = ['owner', 'admin', 'recruiter', 'interviewer'];

export const HR_ROLE_LABELS: Record<HrRole, string> = {
  owner: 'Quản trị (chủ)',
  admin: 'Quản trị',
  recruiter: 'Tuyển dụng',
  interviewer: 'Người phỏng vấn',
};

export const HR_DEFAULT_ROLE: HrRole = 'interviewer';

export type HrPermission =
  | 'team.view'
  | 'overview.full'
  | 'job.view_all'
  | 'job.manage'
  | 'candidate.view_all'
  | 'candidate.manage'
  | 'pipeline.move'
  | 'activity.create'
  | 'interview.manage'
  | 'scorecard.view_all'
  | 'email.manage'
  | 'task.manage'
  | 'employee.view_basic'
  | 'employee.view_sensitive'
  | 'employee.manage'
  | 'export.candidates'
  | 'export.employees'
  | 'settings.manage'
  | 'invite.manage'
  | 'member.manage'
  | 'workspace.edit'
  | 'workspace.delete';

const INTERVIEWER: readonly HrPermission[] = ['activity.create'];

const RECRUITER: readonly HrPermission[] = [
  ...INTERVIEWER,
  'team.view',
  'overview.full',
  'job.view_all',
  'job.manage',
  'candidate.view_all',
  'candidate.manage',
  'pipeline.move',
  'interview.manage',
  'scorecard.view_all',
  'email.manage',
  'task.manage',
  'employee.view_basic',
  'export.candidates',
];

const ADMIN: readonly HrPermission[] = [
  ...RECRUITER,
  'employee.view_sensitive',
  'employee.manage',
  'export.employees',
  'settings.manage',
  'invite.manage',
  'member.manage',
  'workspace.edit',
];

export const HR_PERMISSIONS: Record<HrRole, readonly HrPermission[]> = {
  owner: [...ADMIN, 'workspace.delete'],
  admin: ADMIN,
  recruiter: RECRUITER,
  interviewer: INTERVIEWER,
};

configureWorkspaceRoles({ labels: HR_ROLE_LABELS, permissions: HR_PERMISSIONS, defaultRole: HR_DEFAULT_ROLE,
  assignableRoles: ['admin', 'recruiter', 'interviewer'],
});

export function hrCan(role: string, permission: HrPermission): boolean {
  return can(role, permission);
}

export function requireHr(access: { role: string }, permission: HrPermission): void {
  if (!hrCan(access.role, permission)) throw new BusinessError(403, FORBIDDEN);
}

export function isAdminRole(role: string): boolean {
  return role === 'owner' || role === 'admin';
}
