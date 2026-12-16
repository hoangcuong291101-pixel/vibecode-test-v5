// Layer 1: every row of template_dev/features/team-workspace.md "Examples" that a schema decides.
import { describe, expect, it } from 'vitest';
import {
  changeMemberRoleSchema, createWorkspaceSchema, deleteWorkspaceSchema, deleteWorkspaceSchemaFor, updateWorkspaceSchema,
} from '../workspaces.schema';
import { inviteSchema, respondSchema } from '../invitations.schema';
import { firstError, INVALID, times } from '../../../core/tests/support/first-error';

const NAME_EMPTY = 'Tên nhóm không được để trống.';
const NAME_LONG = 'Tên nhóm tối đa 60 ký tự.';
const COLOR_BAD = 'Màu nhóm không hợp lệ.';
const MISMATCH = 'Tên nhóm nhập lại không khớp.';
const ROLE_BAD = 'Vai trò không hợp lệ.';
const USERNAME_EMPTY = 'Vui lòng nhập tên đăng nhập.';

describe('workspace name', () => {
  it('trims and accepts 60 code points', () => {
    expect(createWorkspaceSchema.parse({ name: ' A ' }).name).toBe('A');
    expect(createWorkspaceSchema.parse({ name: times('🌱', 60) }).name).toBe(times('🌱', 60));
    expect(updateWorkspaceSchema.parse({ name: ' A ' })).toEqual({ name: 'A' });
  });
  it.each([
    ['', NAME_EMPTY], ['   ', NAME_EMPTY], ['\t\n', NAME_EMPTY], [42, NAME_EMPTY], [undefined, NAME_EMPTY],
    [times('🌱', 61), NAME_LONG], [times('x', 61), NAME_LONG],
  ])('create %j → %s', (name, message) => {
    expect(firstError(createWorkspaceSchema, { name, color: 'blue' })).toBe(message);
  });
  it.each([['', NAME_EMPTY], ['   ', NAME_EMPTY], [42, NAME_EMPTY], [times('🌱', 61), NAME_LONG]])('edit %j → %s', (name, message) => {
    expect(firstError(updateWorkspaceSchema, { name })).toBe(message);
  });
  it('keeps markup, emoji and full-width letters as literal text', () => {
    for (const name of ['<b>qa</b>', 'Nhóm 🧪', 'ｎｈｏｍ', 'Nhóm\tA']) {
      expect(createWorkspaceSchema.parse({ name }).name).toBe(name);
    }
  });
});

describe('workspace color', () => {
  it('accepts palette keys; default blue on create; omitted on edit stays omitted', () => {
    expect(createWorkspaceSchema.parse({ name: 'A', color: 'gray' }).color).toBe('gray');
    expect(createWorkspaceSchema.parse({ name: 'A', color: 'purple' }).color).toBe('purple');
    expect(createWorkspaceSchema.parse({ name: 'A' }).color).toBe('blue');
    expect(updateWorkspaceSchema.parse({ name: 'A' })).toEqual({ name: 'A' });
  });
  it.each(['pink', '', null, 'Blue', 3])('%j → Màu nhóm không hợp lệ.', (color) => {
    expect(firstError(createWorkspaceSchema, { name: 'A', color })).toBe(COLOR_BAD);
    expect(firstError(updateWorkspaceSchema, { color })).toBe(COLOR_BAD);
  });
});

describe('delete confirmation', () => {
  const schema = deleteWorkspaceSchemaFor('Nhóm A');
  it('accepts the current name exactly', () => {
    expect(schema.parse({ confirmName: 'Nhóm A' })).toEqual({ confirmName: 'Nhóm A' });
  });
  it.each([undefined, '', 'Nhóm B', 'nhóm a', 'Nhóm A ', ' Nhóm A', 42])('%j → mismatch', (confirmName) => {
    expect(firstError(schema, { confirmName })).toBe(MISMATCH);
  });
  it('the route-level schema refuses a missing confirmation before the name is loaded', () => {
    expect(firstError(deleteWorkspaceSchema, {})).toBe(MISMATCH);
  });
});

describe('member role', () => {
  it.each(['manager', 'member'])('%s is accepted', (role) => {
    expect(firstError(changeMemberRoleSchema, { role })).toBeNull();
  });
  it.each(['owner', 'admin', '', undefined, null, 1])('%j → %s', (role) => {
    expect(firstError(changeMemberRoleSchema, { role })).toBe(ROLE_BAD);
  });
});

describe('invite username (team-checklist)', () => {
  it('trims, lowercases and drops a leading @', () => {
    expect(inviteSchema.parse({ username: ' @LAN ' })).toEqual({ username: 'lan' });
  });
  it.each(['', '   ', '@', ' @ ', 42, null, undefined, ['lan']])('%j → %s', (username) => {
    expect(firstError(inviteSchema, { username })).toBe(USERNAME_EMPTY);
  });
});

it.each(['legacy-name', 'qa.ten', 'qa_ten'])('rejects invalid invitation username %s', (username) => {
  expect(firstError(inviteSchema, { username })).toBe('Tên đăng nhập không đúng định dạng (ví dụ: abc123).');
});

describe('invitation action', () => {
  it.each(['accept', 'decline'])('%s is accepted', (action) => {
    expect(respondSchema.parse({ action })).toEqual({ action });
  });
  it.each(['approve', 'Accept', '', undefined, null, true])('%j → invalid data', (action) => {
    expect(firstError(respondSchema, { action })).toBe(INVALID);
  });
});

describe('body shape', () => {
  it.each([[], 'text', 1, null])('%j is refused by every workspace schema', (body) => {
    for (const schema of [createWorkspaceSchema, updateWorkspaceSchema, deleteWorkspaceSchema, changeMemberRoleSchema, inviteSchema, respondSchema]) {
      expect(firstError(schema, body)).toBe(INVALID);
    }
  });
});
