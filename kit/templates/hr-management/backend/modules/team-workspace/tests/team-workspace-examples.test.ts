// Layer 2: every row of template_dev/features/team-workspace.md "Examples" (team-checklist variant) through the routes.
import { describe, expect, it } from 'vitest';
import { getAssignableRoles, getDefaultWorkspaceRole } from '../../../core/helpers/workspace-roles';
import { callApi } from '../../../core/tests/support/auth-helpers';
import { invitePerson, makeScenario, send, sendJson, uniqueName, userId } from '../../../core/tests/support/team-helpers';
import { INVALID, NO_WORKSPACE, expectError, expectNotAnObjectRefused, times } from '../../../core/tests/support/example-helpers';

const NAME_EMPTY = 'Tên nhóm không được để trống.';
const NAME_LONG = 'Tên nhóm tối đa 60 ký tự.';
const COLOR_BAD = 'Màu nhóm không hợp lệ.';
const MISMATCH = 'Tên nhóm nhập lại không khớp.';
const ROLE_BAD = 'Vai trò không hợp lệ.';
const UNKNOWN = 'Không tìm thấy tài khoản này.';
const NOT_A_MEMBER = 'Không tìm thấy thành viên này.';

async function account(prefix: string): Promise<string> {
  const name = uniqueName(prefix);
  await callApi('/api/auth/me', {}, name);
  return name;
}

describe('workspace name and color', () => {
  it('create: trims, accepts 60 emoji, defaults to blue; every wrong value has its sentence', async () => {
    const owner = await account('wsn');
    const trimmed = await sendJson(owner, 'POST', '/api/workspaces', { name: ' A ' });
    expect(trimmed.status).toBe(201);
    expect(trimmed.body).toMatchObject({ name: 'A', color: 'blue' });
    const long = await sendJson(owner, 'POST', '/api/workspaces', { name: times('🌱', 60), color: 'purple' });
    expect(long.body).toMatchObject({ name: times('🌱', 60), color: 'purple' });
    const literal = await sendJson(owner, 'POST', '/api/workspaces', { name: '<b>qa</b>', color: 'gray' });
    expect(literal.body).toMatchObject({ name: '<b>qa</b>', color: 'gray' });
    for (const name of ['', '   ', '\t\n', 42]) await expectError(owner, 'POST', '/api/workspaces', { name }, 400, NAME_EMPTY);
    await expectError(owner, 'POST', '/api/workspaces', {}, 400, NAME_EMPTY);
    await expectError(owner, 'POST', '/api/workspaces', { name: times('🌱', 61) }, 400, NAME_LONG);
    for (const color of ['pink', '', null]) await expectError(owner, 'POST', '/api/workspaces', { name: 'A', color }, 400, COLOR_BAD);
    await expectNotAnObjectRefused(owner, 'POST', '/api/workspaces');
    expect((await sendJson(owner, 'GET', '/api/workspaces')).body.items).toHaveLength(3);
  });

  it('edit: omitted color stays, wrong values have their sentence and change nothing', async () => {
    const s = await makeScenario();
    const renamed = await sendJson(s.owner, 'PATCH', '/api/workspace', { name: ' Nhóm mới ' }, s.ws);
    expect(renamed.body).toMatchObject({ name: 'Nhóm mới', color: 'teal' });
    expect((await sendJson(s.owner, 'PATCH', '/api/workspace', { color: 'gray' }, s.ws)).body).toMatchObject({ name: 'Nhóm mới', color: 'gray' });
    for (const name of ['', '   ', 42]) await expectError(s.owner, 'PATCH', '/api/workspace', { name }, 400, NAME_EMPTY, s.ws);
    await expectError(s.owner, 'PATCH', '/api/workspace', { name: times('🌱', 61) }, 400, NAME_LONG, s.ws);
    for (const color of ['pink', '', null]) await expectError(s.owner, 'PATCH', '/api/workspace', { color }, 400, COLOR_BAD, s.ws);
    await expectNotAnObjectRefused(s.owner, 'PATCH', '/api/workspace', s.ws);
    expect((await sendJson(s.owner, 'GET', '/api/workspace', undefined, s.ws)).body).toMatchObject({ name: 'Nhóm mới', color: 'gray' });
  });
});

describe('delete confirmation', () => {
  it('missing, wrong or right-plus-space is refused; the exact name deletes', async () => {
    const s = await makeScenario();
    const name = 'Nhóm thử';
    await expectError(s.owner, 'DELETE', '/api/workspace', undefined, 400, MISMATCH, s.ws);
    for (const confirmName of [undefined, '', 'Nhóm khác', 'nhóm thử', `${name} `, ` ${name}`]) {
      await expectError(s.owner, 'DELETE', '/api/workspace', { confirmName }, 400, MISMATCH, s.ws);
    }
    await expectNotAnObjectRefused(s.owner, 'DELETE', '/api/workspace', s.ws);
    expect((await sendJson(s.owner, 'DELETE', '/api/workspace', { confirmName: name }, s.ws)).status).toBe(200);
    expect((await sendJson(s.owner, 'GET', '/api/workspace', undefined, s.ws)).status).toBe(403);
  });
});

describe('member role and member id', () => {
  it('manager and member are accepted; owner, unknown and missing are refused', async () => {
    const s = await makeScenario();
    const member = await userId(s.member);
    const [managerRole] = getAssignableRoles();
    const defaultRole = getDefaultWorkspaceRole();
    expect((await sendJson(s.owner, 'PATCH', `/api/workspace/members/${member}`, { role: managerRole }, s.ws)).body.role).toBe(managerRole);
    expect((await sendJson(s.owner, 'PATCH', `/api/workspace/members/${member}`, { role: defaultRole }, s.ws)).body.role).toBe(defaultRole);
    for (const role of ['owner', 'guest', '', null]) {
      await expectError(s.owner, 'PATCH', `/api/workspace/members/${member}`, { role }, 400, ROLE_BAD, s.ws);
    }
    await expectError(s.owner, 'PATCH', `/api/workspace/members/${member}`, {}, 400, ROLE_BAD, s.ws);
    await expectNotAnObjectRefused(s.owner, 'PATCH', `/api/workspace/members/${member}`, s.ws);
  });

  it('a missing row, a foreign id or a non-integer is 404', async () => {
    const s = await makeScenario();
    const outsider = await userId(s.outsider);
    const defaultRole = getDefaultWorkspaceRole();
    for (const id of [String(outsider), '999999', '0', 'abc', '1.5', '-1']) {
      await expectError(s.owner, 'PATCH', `/api/workspace/members/${id}`, { role: defaultRole }, 404, NOT_A_MEMBER, s.ws);
      await expectError(s.owner, 'DELETE', `/api/workspace/members/${id}`, undefined, 404, NOT_A_MEMBER, s.ws);
    }
  });
});

describe('invite by username', () => {
  it('" @NAME " is trimmed, lowercased and the @ dropped', async () => {
    const s = await makeScenario();
    const invited = await sendJson(s.owner, 'POST', '/api/workspace/invitations', { username: ` @${s.outsider.toUpperCase()} ` }, s.ws);
    expect(invited.status).toBe(201);
    expect((invited.body.invitee as { username: string }).username).toBe(s.outsider);

  });

  it('format errors, unknown users, members and pending invitations have their own sentences', async () => {
    const s = await makeScenario();
    for (const username of ['', '   ', '@', ' @ ', 42, null, ['x']]) {
      await expectError(s.owner, 'POST', '/api/workspace/invitations', { username }, 400, 'Vui lòng nhập tên đăng nhập.', s.ws);
    }
    await expectError(s.owner, 'POST', '/api/workspace/invitations', {}, 400, 'Vui lòng nhập tên đăng nhập.', s.ws);
    for (const username of ['legacy-name', 'qa.ten', 'qa_ten']) {
      await expectError(s.owner, 'POST', '/api/workspace/invitations', { username }, 400, 'Tên đăng nhập không đúng định dạng (ví dụ: abc123).', s.ws);
    }
    await expectError(s.owner, 'POST', '/api/workspace/invitations', { username: 'khongcoaica' }, 400, UNKNOWN, s.ws);
    await expectError(s.owner, 'POST', '/api/workspace/invitations', { username: `@${s.member}` }, 400, 'Tài khoản này đã ở trong nhóm.', s.ws);
    await invitePerson(s.ws, s.owner, s.outsider);
    await expectError(s.owner, 'POST', '/api/workspace/invitations', { username: s.outsider.toUpperCase() }, 400, 'Tài khoản này đã có lời mời đang chờ.', s.ws);
    await expectNotAnObjectRefused(s.owner, 'POST', '/api/workspace/invitations', s.ws);
  });
});

describe('answer an invitation', () => {
  it('accept and decline work once; other or missing action is invalid; used or revoked is no longer valid', async () => {
    const s = await makeScenario();
    const invitation = await invitePerson(s.ws, s.owner, s.outsider);
    const path = `/api/invitations/${invitation.id}`;
    for (const action of ['approve', 'Accept', '', null, true]) await expectError(s.outsider, 'PATCH', path, { action }, 400, INVALID);
    await expectError(s.outsider, 'PATCH', path, {}, 400, INVALID);
    await expectNotAnObjectRefused(s.outsider, 'PATCH', path);
    expect((await sendJson(s.outsider, 'PATCH', path, { action: 'accept' })).body.status).toBe('accepted');
    await expectError(s.outsider, 'PATCH', path, { action: 'decline' }, 400, 'Lời mời này không còn hiệu lực.');

    const other = await account('dec');
    const second = await invitePerson(s.ws, s.owner, other);
    expect((await sendJson(other, 'PATCH', `/api/invitations/${second.id}`, { action: 'decline' })).body.status).toBe('declined');
    await expectError(other, 'PATCH', `/api/invitations/${second.id}`, { action: 'accept' }, 400, 'Lời mời này không còn hiệu lực.');

    const third = await account('rev');
    const revoked = await invitePerson(s.ws, s.owner, third);
    await sendJson(s.owner, 'DELETE', `/api/workspace/invitations/${revoked.id}`, undefined, s.ws);
    await expectError(third, 'PATCH', `/api/invitations/${revoked.id}`, { action: 'accept' }, 400, 'Lời mời này không còn hiệu lực.');
  });
});

describe('X-Workspace-Id header', () => {
  it('"<id>" works for a member; missing, 0, abc, 1.5 or a foreign workspace is 403 no-workspace', async () => {
    const s = await makeScenario();
    expect((await send(s.member, 'GET', '/api/workspace', undefined, s.ws)).status).toBe(200);
    const foreign = (await sendJson(s.outsider, 'POST', '/api/workspaces', { name: 'Riêng' })).body.id;
    const headers: (string | undefined)[] = [undefined, '0', 'abc', '1.5', '-1', String(foreign)];
    for (const header of headers) {
      const init: RequestInit = header === undefined ? {} : { headers: { 'X-Workspace-Id': header } };
      const response = await callApi('/api/workspace', init, s.member);
      expect({ status: response.status, body: await response.json() }, String(header)).toEqual({
        status: 403, body: { error: NO_WORKSPACE, code: 'no-workspace' },
      });
    }
  });

});
