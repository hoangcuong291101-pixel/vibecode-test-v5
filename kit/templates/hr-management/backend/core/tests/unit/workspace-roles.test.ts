import { describe, expect, it } from 'vitest';
import {
  can,
  DEFAULT_ROLE,
  FULL_VIEW_ROLES_SQL,
  ROLE_IDS,
  ROLE_LABELS,
  VISIBILITY,
  type Permission,
} from '../../helpers/workspace-roles';

const ALL_PERMISSIONS: readonly Permission[] = [
  'task.edit',
  'subtask.edit',
  'task.delete',
  'team.view',
  'label.create',
  'label.edit',
  'label.delete',
  'comment.delete_any',
  'invite.manage',
  'status.manage',
  'workspace.edit',
  'member.manage',
];

describe('workspace roles and permissions', () => {
  it('defines expected role constants, labels, and visibility', () => {
    expect(ROLE_IDS).toEqual(['owner', 'manager', 'member']);
    expect(DEFAULT_ROLE).toBe('member');
    expect(ROLE_LABELS).toEqual({
      owner: 'Chủ nhóm',
      manager: 'Quản lý',
      member: 'Thành viên',
    });
    expect(VISIBILITY).toEqual({
      owner: 'all',
      manager: 'all',
      member: 'assigned',
    });
    expect(FULL_VIEW_ROLES_SQL).toBe("'owner', 'manager'");
  });

  it('grants all permissions to owner', () => {
    for (const permission of ALL_PERMISSIONS) {
      expect(can('owner', permission)).toBe(true);
    }
  });

  it('grants manager all permissions except workspace.edit and member.manage', () => {
    const denied = new Set<Permission>(['workspace.edit', 'member.manage']);
    for (const permission of ALL_PERMISSIONS) {
      expect(can('manager', permission)).toBe(!denied.has(permission));
    }
  });

  it('grants member only task.edit, subtask.edit, and task.delete', () => {
    const allowed = new Set<Permission>(['task.edit', 'subtask.edit', 'task.delete']);
    for (const permission of ALL_PERMISSIONS) {
      expect(can('member', permission)).toBe(allowed.has(permission));
    }
  });
});
