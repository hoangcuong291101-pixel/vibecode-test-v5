import { describe, expect, it } from 'vitest';
import {
  can,
  canViewTeam,
  PERMISSION_TABLE,
  ROLE_LABELS,
  ROLES,
  type Permission,
} from '../roles';

const ALL_PERMISSIONS: Permission[] = [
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

describe('fe workspace roles', () => {
  it('defines role labels, ordered roles, and permission table', () => {
    expect(ROLES).toEqual(['owner', 'manager', 'member']);
    expect(ROLE_LABELS).toEqual({
      owner: 'Chủ nhóm',
      manager: 'Quản lý',
      member: 'Thành viên',
    });
    expect(PERMISSION_TABLE.length).toBeGreaterThanOrEqual(10);
  });

  it('U1 matches backend permission matrix for owner, manager, and member', () => {
    for (const permission of ALL_PERMISSIONS) {
      expect(can('owner', permission)).toBe(true);
    }

    const managerDenied = new Set<Permission>(['workspace.edit', 'member.manage']);
    for (const permission of ALL_PERMISSIONS) {
      expect(can('manager', permission)).toBe(!managerDenied.has(permission));
    }

    const memberAllowed = new Set<Permission>(['task.edit', 'subtask.edit', 'task.delete']);
    for (const permission of ALL_PERMISSIONS) {
      expect(can('member', permission)).toBe(memberAllowed.has(permission));
    }
  });

  it('canViewTeam allows owner and manager only', () => {
    expect(canViewTeam('owner')).toBe(true);
    expect(canViewTeam('manager')).toBe(true);
    expect(canViewTeam('member')).toBe(false);
  });
});
