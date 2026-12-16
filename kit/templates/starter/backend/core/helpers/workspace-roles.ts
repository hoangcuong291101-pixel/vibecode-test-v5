// Roles and permissions of a workspace (SPEC "Bảng quyền"). The browser keeps the same table in web-app-frontend/modules/team-workspace/roles.ts.
export type Role = 'owner' | 'manager' | 'member';

export const ROLE_IDS: readonly Role[] = ['owner', 'manager', 'member'];

export const ROLE_LABELS: Record<Role, string> = {
  owner: 'Chủ nhóm',
  manager: 'Quản lý',
  member: 'Thành viên',
};

// Given to a person who accepts an invitation.
export const DEFAULT_ROLE: Role = 'member';

export type Permission =
  | 'team.view'
  | 'task.edit'
  | 'subtask.edit'
  | 'task.delete'
  | 'label.create'
  | 'label.edit'
  | 'label.delete'
  | 'comment.delete_any'
  | 'invite.manage'
  | 'status.manage'
  | 'workspace.edit'
  | 'member.manage';

// Every member of a workspace may create, edit and delete the tasks they can see, and edit their subtasks.
const MEMBER_PERMISSIONS: readonly Permission[] = ['task.edit', 'subtask.edit', 'task.delete'];

const MANAGER_PERMISSIONS: readonly Permission[] = [
  ...MEMBER_PERMISSIONS,
  'team.view',
  'label.create',
  'label.edit',
  'label.delete',
  'comment.delete_any',
  'invite.manage',
  'status.manage',
];

const PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: [...MANAGER_PERMISSIONS, 'workspace.edit', 'member.manage'],
  manager: MANAGER_PERMISSIONS,
  member: MEMBER_PERMISSIONS,
};

const customPermissions: Record<string, readonly string[]> = {};
const customRoleLabels: Record<string, string> = {};
let customDefaultRole: string | null = null;
let customFormerOwnerRole: string | null = null;
let customAssignableRoles: readonly string[] | null = null;

export function configureWorkspaceRoles(config: {
  labels?: Record<string, string>;
  permissions?: Record<string, readonly string[]>;
  defaultRole?: string;
  // Role the previous owner gets after transferring ownership (default 'manager').
  formerOwnerRole?: string;
  // Roles allowed in PATCH /api/workspace/members/:userId (default ['manager', 'member']).
  assignableRoles?: readonly string[];
}): void {
  if (config.labels) Object.assign(customRoleLabels, config.labels);
  if (config.permissions) Object.assign(customPermissions, config.permissions);
  if (config.defaultRole) customDefaultRole = config.defaultRole;
  if (config.formerOwnerRole) customFormerOwnerRole = config.formerOwnerRole;
  if (config.assignableRoles) customAssignableRoles = config.assignableRoles;
}

export function getFormerOwnerRole(): string {
  return customFormerOwnerRole ?? 'manager';
}

export function getAssignableRoles(): readonly string[] {
  return customAssignableRoles ?? ['manager', 'member'];
}

export function getDefaultWorkspaceRole(): string {
  return customDefaultRole ?? DEFAULT_ROLE;
}

export function getWorkspaceRoleLabel(role: string): string {
  return customRoleLabels[role] ?? ROLE_LABELS[role as Role] ?? role;
}

export function can(role: Role | string, permission: Permission | string): boolean {
  const custom = customPermissions[role];
  if (custom) return custom.includes(permission);
  const base = PERMISSIONS[role as Role];
  return base ? base.includes(permission as Permission) : false;
}

// `all` sees every task of the workspace; `assigned` sees only tasks whose assignee is the caller.
export const VISIBILITY: Record<Role, 'all' | 'assigned'> = {
  owner: 'all',
  manager: 'all',
  member: 'assigned',
};

// Roles that see every task; used inside SQL (constants, never user input).
export const FULL_VIEW_ROLES_SQL = ROLE_IDS.filter((role) => VISIBILITY[role] === 'all')
  .map((role) => `'${role}'`)
  .join(', ');
