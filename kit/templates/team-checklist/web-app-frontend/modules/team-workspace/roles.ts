// Permission codes and the role table (specs/SPEC.md "Bảng quyền"). Mirror of be/workspace-roles.ts: keep both in sync.
import type { Role } from '../../core/api/types';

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

// Every member may create, edit and delete the tasks they can see, and edit their subtasks.
const MEMBER_PERMISSIONS: Permission[] = ['task.edit', 'subtask.edit', 'task.delete'];

const MANAGER_PERMISSIONS: Permission[] = [
  ...MEMBER_PERMISSIONS,
  'team.view',
  'label.create',
  'label.edit',
  'label.delete',
  'comment.delete_any',
  'invite.manage',
  'status.manage',
];

const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: [...MANAGER_PERMISSIONS, 'workspace.edit', 'member.manage'],
  manager: MANAGER_PERMISSIONS,
  member: MEMBER_PERMISSIONS,
};

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

// Owner and manager see the team page.
export const canViewTeam = (role: Role): boolean => can(role, 'team.view');

export const ROLE_LABELS: Record<Role, string> = { owner: 'Chủ nhóm', manager: 'Quản lý', member: 'Thành viên' };
export const ROLES: Role[] = ['owner', 'manager', 'member'];

export type PermissionRow = { label: string; codes: string; allowed: Record<Role, boolean> };

// One row of the table in the "Vai trò & quyền" tab. `codes` is shown next to the label.
export const PERMISSION_TABLE: PermissionRow[] = [
  { label: 'Tạo việc, xem việc được giao cho mình, sửa và xoá việc, thêm, sửa, xoá việc con, bình luận, sửa và xoá bình luận của mình', codes: 'task.edit, subtask.edit, task.delete', allowed: { owner: true, manager: true, member: true } },
  { label: 'Xem trang nhóm và mọi việc của nhóm', codes: 'team.view', allowed: { owner: true, manager: true, member: false } },
  { label: 'Tạo, sửa, xoá nhãn', codes: 'label.create, label.edit, label.delete', allowed: { owner: true, manager: true, member: false } },
  { label: 'Xoá bình luận của người khác', codes: 'comment.delete_any', allowed: { owner: true, manager: true, member: false } },
  { label: 'Mời bằng tên đăng nhập và thu hồi lời mời', codes: 'invite.manage', allowed: { owner: true, manager: true, member: false } },
  { label: 'Đổi tên, đổi màu nhóm', codes: 'workspace.edit', allowed: { owner: true, manager: false, member: false } },
  { label: 'Đổi vai trò, xoá thành viên', codes: 'member.manage', allowed: { owner: true, manager: false, member: false } },
  { label: 'Quản lý trạng thái', codes: 'status.manage', allowed: { owner: true, manager: true, member: false } },
  { label: 'Chuyển quyền chủ nhóm', codes: 'ownership.transfer', allowed: { owner: true, manager: false, member: false } },
  { label: 'Xoá nhóm', codes: '', allowed: { owner: true, manager: false, member: false } },
  { label: 'Rời nhóm (chủ nhóm cần chuyển quyền trước)', codes: '', allowed: { owner: false, manager: true, member: true } },
];
