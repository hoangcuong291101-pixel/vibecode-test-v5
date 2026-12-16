// Tests for team-workspace: roles, invitations, limits (SPEC "Bảng quyền", "Phạm vi thấy dữ liệu").
import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:test';
import { can, getAssignableRoles, getDefaultWorkspaceRole, getFormerOwnerRole } from '../../../core/helpers/workspace-roles';

import { callApi } from '../../../core/tests/support/auth-helpers';
import { invitePerson, join, makeScenario, sendJson, uniqueName, userId } from '../../../core/tests/support/team-helpers';

describe('roles and permissions', () => {

  it('R3 only the owner edits the workspace; an outsider or a missing header gets 403 no-workspace', async () => {
    const s = await makeScenario();
    await userId(s.owner); // first request loads the app (and its role configuration)
    const managerCanEdit = can(getAssignableRoles()[0], 'workspace.edit');
    expect((await sendJson(s.manager, 'PATCH', '/api/workspace', { name: 'Mới' }, s.ws)).status).toBe(managerCanEdit ? 200 : 403);
    expect((await sendJson(s.owner, 'PATCH', '/api/workspace', { name: 'Mới' }, s.ws)).body.name).toBe('Mới');
    const leave = await sendJson(s.owner, 'DELETE', `/api/workspace/members/${await userId(s.owner)}`, undefined, s.ws);
    expect(leave).toEqual({ status: 400, body: { error: 'Hãy chuyển quyền chủ nhóm trước khi rời nhóm.' } });
    const outside = await sendJson(s.outsider, 'GET', '/api/workspace', undefined, s.ws);
    expect(outside.status).toBe(403);
    expect(outside.body.code).toBe('no-workspace');
    expect((await sendJson(s.owner, 'GET', '/api/workspace')).body.code).toBe('no-workspace');
    expect((await sendJson(s.member, 'PATCH', `/api/workspace/members/${await userId(s.manager)}`, { role: getDefaultWorkspaceRole() }, s.ws)).status).toBe(403);
  });

  it('R1 only the owner can transfer ownership to another member', async () => {
    const s = await makeScenario();
    const target = await userId(s.manager);
    expect((await sendJson(s.manager, 'POST', '/api/workspace/transfer-ownership', { userId: target }, s.ws)).status).toBe(403);
    expect((await sendJson(s.owner, 'POST', '/api/workspace/transfer-ownership', { userId: await userId(s.owner) }, s.ws)).body.error).toBe('Hãy chọn một thành viên khác.');
    expect((await sendJson(s.owner, 'POST', '/api/workspace/transfer-ownership', { userId: await userId(s.outsider) }, s.ws)).status).toBe(404);
    expect((await sendJson(s.owner, 'POST', '/api/workspace/transfer-ownership', { userId: target }, s.ws)).status).toBe(200);
    expect((await sendJson(s.manager, 'GET', '/api/workspace', undefined, s.ws)).body.role).toBe('owner');
    expect((await sendJson(s.owner, 'GET', '/api/workspace', undefined, s.ws)).body.role).toBe(getFormerOwnerRole());
    expect((await sendJson(s.owner, 'POST', '/api/workspace/transfer-ownership', { userId: await userId(s.member) }, s.ws)).status).toBe(403);
  });

  it('concurrent transfers keep exactly one owner', async () => {
    const s = await makeScenario();
    const transfer = '/api/workspace/transfer-ownership';
    const ids = await Promise.all([userId(s.manager), userId(s.member)]);
    const results = await Promise.all(ids.map(userId => sendJson(s.owner, 'POST', transfer, { userId }, s.ws)));
    expect(results.filter(result => result.status === 200)).toHaveLength(1);
    expect(results.filter(result => result.status === 403 || result.status === 409)).toHaveLength(1);
    const members = (await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws)).body.items as { role: string }[];
    expect(members.filter(member => member.role === 'owner')).toHaveLength(1);
  });
});

describe('invitations and leaving', () => {

  it('a manager (or the owner, when managers cannot invite) revokes a pending invitation and the invited person can no longer answer it', async () => {
    const s = await makeScenario();
    const invitation = await invitePerson(s.ws, s.owner, s.outsider);
    // A template may give its manager-like role no invite.manage (inventory): then the manager is refused and the owner revokes.
    const managerCanRevoke = can(getAssignableRoles()[0], 'invite.manage');
    const byManager = await sendJson(s.manager, 'DELETE', `/api/workspace/invitations/${invitation.id}`, undefined, s.ws);
    expect(byManager.status).toBe(managerCanRevoke ? 200 : 403);
    if (!managerCanRevoke) expect((await sendJson(s.owner, 'DELETE', `/api/workspace/invitations/${invitation.id}`, undefined, s.ws)).status).toBe(200);
    expect(await sendJson(s.outsider, 'PATCH', `/api/invitations/${invitation.id}`, { action: 'accept' })).toEqual({ status: 400, body: { error: 'Lời mời này không còn hiệu lực.' } });
    expect((await sendJson(s.owner, 'GET', '/api/workspace/invitations', undefined, s.ws)).body.items).toHaveLength(0);
  });

});

describe('multiple workspaces', () => {

  it('join helper keeps working for a second workspace of the same person', async () => {
    const s = await makeScenario();
    const second = await sendJson(s.member, 'POST', '/api/workspaces', { name: 'Của tôi', color: 'green' });
    await join(second.body.id, s.member, s.outsider);
    const mine = (await sendJson(s.member, 'GET', '/api/workspaces?scope=managed')).body.items as unknown as { name: string }[];
    expect(mine.map((w) => w.name)).toEqual(['Của tôi']);
  });
});

describe('workspace and member limits', () => {
  it('enforces 20 workspaces per user on create and invitation accept', async () => {
    const s = await makeScenario();
    const fullUser = uniqueName('maxws');
    await callApi('/api/auth/me', {}, fullUser);
    const existing = ((await sendJson(fullUser, 'GET', '/api/workspaces')).body.items as unknown[]).length;
    for (let i = existing; i < 20; i += 1) {
      const created = await sendJson(fullUser, 'POST', '/api/workspaces', { name: `Nhóm ${i}`, color: 'blue' });
      expect(created.status).toBe(201);
    }

    const overflow = await sendJson(fullUser, 'POST', '/api/workspaces', { name: 'Nhóm 21', color: 'red' });
    expect(overflow).toEqual({ status: 400, body: { error: 'Bạn đã ở trong tối đa 20 nhóm.' } });

    const invitation = await invitePerson(s.ws, s.owner, fullUser);
    const accept = await sendJson(fullUser, 'PATCH', `/api/invitations/${invitation.id}`, { action: 'accept' });
    expect(accept).toEqual({ status: 400, body: { error: 'Bạn đã ở trong tối đa 20 nhóm.' } });
  });

  it('R2 enforces 50 members per workspace when accepting an invitation', async () => {
    const s = await makeScenario();
    const now = new Date().toISOString();
    const row = await env.DB.prepare('SELECT COUNT(*) AS cnt FROM workspace_members WHERE workspace_id = ?').bind(s.ws).first<{ cnt: number }>();
    const currentCount = row?.cnt ?? 0;

    const defaultRole = getDefaultWorkspaceRole();
    for (let i = currentCount; i < 50; i += 1) {
      const uname = uniqueName(`m${i}`);
      const inserted = await env.DB.prepare(
        'INSERT INTO users (username, display_name, password_hash, password_salt, password_iterations, created_at) VALUES (?, ?, ?, ?, ?, ?) RETURNING id',
      ).bind(uname, uname, 'x', 'y', 100000, now).first<{ id: number }>();
      await env.DB.prepare(
        'INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)',
      ).bind(s.ws, inserted!.id, defaultRole, now).run();
    }

    const invitation = await invitePerson(s.ws, s.owner, s.outsider);
    const accept = await sendJson(s.outsider, 'PATCH', `/api/invitations/${invitation.id}`, { action: 'accept' });
    expect(accept).toEqual({ status: 400, body: { error: 'Nhóm đã đủ 50 thành viên.' } });
  });
});
