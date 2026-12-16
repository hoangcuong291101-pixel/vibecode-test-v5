import { BusinessError } from '../errors';
import { can as baseCan, configureWorkspaceRoles } from './workspace-roles';
import type { Role } from './workspace-roles';

export type WorkspaceRole = Role;

export type Permission =
  | 'workspace.edit'
  | 'workspace.delete'
  | 'member.manage'
  | 'invite.manage'
  | 'team.view'
  | 'shop.edit'
  | 'product.manage'
  | 'catalog.manage'
  | 'customer.delete'
  | 'stock.out'
  | 'stock.adjust'
  | 'stock.cancel'
  | 'count.balance'
  | 'count.cancel'
  | 'order.cancel'
  | 'report.view'
  | 'cost.view';

const OWNER_ONLY_PERMISSIONS: readonly Permission[] = [
  'workspace.edit',
  'workspace.delete',
  'member.manage',
  'invite.manage',
  'shop.edit',
  'product.manage',
  'catalog.manage',
  'customer.delete',
  'stock.out',
  'stock.adjust',
  'stock.cancel',
  'count.balance',
  'count.cancel',
  'order.cancel',
  'report.view',
  'cost.view',
];

export function initShopWorkspaceRoles(): void {
  configureWorkspaceRoles({
    labels: { owner: 'Chủ cửa hàng', member: 'Nhân viên' },
    permissions: {
      owner: [...OWNER_ONLY_PERMISSIONS, 'team.view'],
      member: ['team.view'],
    },
    defaultRole: 'member',
    formerOwnerRole: 'member',
    assignableRoles: ['member'],
  });
}

const OWNER_ONLY_SET = new Set<Permission>(OWNER_ONLY_PERMISSIONS);

export function can(role: Role | WorkspaceRole | undefined, permission: Permission): boolean {
  if (!role) return false;
  if (role === 'owner') return true;
  if (baseCan(role, permission)) return true;
  return !OWNER_ONLY_SET.has(permission);
}

export function requirePermission(role: Role | WorkspaceRole | undefined, permission: Permission): void {
  if (!can(role, permission)) {
    throw new BusinessError(403, 'Bạn không có quyền làm việc này.');
  }
}
