// HR workspace schemas: shared team-workspace schemas + HR role/invite-code schemas.
import { describe, expect, it } from 'vitest';
import { UPDATE_EMPTY } from '../../../core/pure/common';
import { firstError } from '../../../core/tests/support/first-error';
import {
  CONFIRMATION_MISMATCH,
  createWorkspaceSchema,
  deleteWorkspaceSchema,
  deleteWorkspaceSchemaFor,
  transferOwnershipSchema,
  updateWorkspaceSchema,
} from '../../../modules/team-workspace/index';
import { createInviteCodeSchema, hrChangeMemberRoleSchema as changeMemberRoleSchema } from '../../../modules/recruiting/index';

describe('common/schemas/workspaces', () => {
  it('R1 validates workspace create, update, delete, role, invite, and ownership schemas', () => {
    expect(createWorkspaceSchema.parse({ name: '  Hoa Sen  ' })).toEqual({ name: 'Hoa Sen', color: 'blue' });
    expect(firstError(createWorkspaceSchema, { name: '' })).toBe('Tên nhóm không được để trống.');
    expect(firstError(createWorkspaceSchema, { name: 'a'.repeat(61) })).toBe('Tên nhóm tối đa 60 ký tự.');
    expect(firstError(createWorkspaceSchema, { name: 'Hoa Sen', color: 'black' })).toBe('Màu nhóm không hợp lệ.');

    expect(firstError(updateWorkspaceSchema, {})).toBe(UPDATE_EMPTY);
    expect(updateWorkspaceSchema.parse({ color: 'teal' })).toEqual({ color: 'teal' });

    expect(firstError(deleteWorkspaceSchema, { confirmName: '' })).toBe(CONFIRMATION_MISMATCH);
    const forWs = deleteWorkspaceSchemaFor('Hoa Sen');
    expect(forWs.parse({ confirmName: 'Hoa Sen' })).toEqual({ confirmName: 'Hoa Sen' });
    expect(firstError(forWs, { confirmName: 'hoa sen' })).toBe(CONFIRMATION_MISMATCH);

    expect(changeMemberRoleSchema.parse({ role: 'recruiter' })).toEqual({ role: 'recruiter' });
    expect(firstError(changeMemberRoleSchema, { role: 'owner' })).toBe('Vai trò không hợp lệ.');
    expect(createInviteCodeSchema.parse({ role: 'interviewer' })).toEqual({ role: 'interviewer' });
    expect(transferOwnershipSchema.parse({ userId: 2 })).toEqual({ userId: 2 });
    expect(transferOwnershipSchema.safeParse({ userId: 0 }).success).toBe(false);
  });
});
