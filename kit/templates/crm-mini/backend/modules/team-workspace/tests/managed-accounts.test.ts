// Tests for team-workspace R4: accounts created by the workspace (create, reset password, disable).
import { describe, it, expect } from 'vitest';
import { getAssignableRoles } from '../../../core/helpers/workspace-roles';
import { callApiAnonymous, jsonBody } from '../../../core/tests/support/helpers';
import { env } from 'cloudflare:workers';
import { makeScenario, sendJson, uniqueName, userId } from '../../../core/tests/support/team-helpers';
import type { Scenario } from '../../../core/tests/support/team-helpers';

const PASSWORD = 'Matkhau123';
const DISABLED = 'Tài khoản đã bị khoá. Hãy liên hệ người quản lý.';
const NOT_FOUND = 'Không tìm thấy thành viên này.';
const NOT_ALLOWED = 'Không thể thao tác với tài khoản này.';

const signIn = (username: string, password: string) =>
  callApiAnonymous('/api/auth/sign-in', jsonBody('POST', { username, password }));
const role = () => getAssignableRoles()[0];

async function createAccount(s: Scenario, fields: Record<string, unknown> = {}, as = s.owner) {
  const username = uniqueName('acc');
  const sent = await sendJson(as, 'POST', '/api/workspace/accounts', { username, displayName: 'Người Mới', password: PASSWORD, role: role(), ...fields }, s.ws);
  return { username, ...sent };
}

describe('managed accounts', () => {
  it('R4 creating an account needs invite.manage, a valid role and a free username', async () => {
    const s = await makeScenario();
    expect((await createAccount(s, {}, s.member)).status).toBe(403);
    expect((await createAccount(s, { role: 'owner' })).body.error).toBe('Vai trò không hợp lệ.');
    const created = await createAccount(s);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ username: created.username, role: role(), managed: true, disabled: false });
    expect((await createAccount(s, { username: created.username })).status).toBe(409);
    expect((await signIn(created.username, PASSWORD)).status).toBe(200);
    const listed = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const row = listed.body.items.find((m) => m.username === created.username);
    expect(row).toMatchObject({ managed: true, disabled: false });
    expect(listed.body.items.find((m) => m.username === s.member)).toMatchObject({ managed: false, disabled: false });
  });

  it('R4 resetting the password rejects the old one and ends old sessions', async () => {
    const s = await makeScenario();
    const created = await createAccount(s);
    const oldSignIn = await signIn(created.username, PASSWORD);
    const cookie = (oldSignIn.headers.get('set-cookie') ?? '').split(';')[0];
    const id = created.body.userId as number;
    expect((await sendJson(s.member, 'PUT', `/api/workspace/accounts/${id}/password`, { password: 'Khac12345' }, s.ws)).status).toBe(403);
    expect((await sendJson(s.owner, 'PUT', `/api/workspace/accounts/${id}/password`, { password: 'Khac12345' }, s.ws)).body).toEqual({ ok: true });
    expect((await signIn(created.username, PASSWORD)).status).toBe(401);
    expect((await signIn(created.username, 'Khac12345')).status).toBe(200);
    expect((await callApiAnonymous('/api/auth/me', { headers: { cookie } })).status).toBe(401);
  });

  it('R4 disabling blocks sign-in and ends sessions; enabling lets the person back in', async () => {
    const s = await makeScenario();
    const created = await createAccount(s);
    const id = created.body.userId as number;
    const cookie = ((await signIn(created.username, PASSWORD)).headers.get('set-cookie') ?? '').split(';')[0];
    const off = await sendJson(s.owner, 'PATCH', `/api/workspace/accounts/${id}`, { disabled: true }, s.ws);
    expect(off.body).toMatchObject({ userId: id, disabled: true, managed: true });
    const blocked = await signIn(created.username, PASSWORD);
    expect(blocked.status).toBe(401);
    expect(((await blocked.json()) as { error: string }).error).toBe(DISABLED);
    expect((await callApiAnonymous('/api/auth/me', { headers: { cookie } })).status).toBe(401);
    expect((await sendJson(s.owner, 'PATCH', `/api/workspace/accounts/${id}`, { disabled: false }, s.ws)).body.disabled).toBe(false);
    expect((await signIn(created.username, PASSWORD)).status).toBe(200);
  });

  it('R4 only accounts created by this workspace, never the owner or yourself', async () => {
    const s = await makeScenario();
    const other = await makeScenario();
    const foreign = await createAccount(other, {}, other.owner);
    const own = await createAccount(s);
    const path = (id: number) => `/api/workspace/accounts/${id}`;
    // Self-registered member of this workspace.
    const selfRegistered = await userId(s.member);
    expect((await sendJson(s.owner, 'PATCH', path(selfRegistered), { disabled: true }, s.ws)).body.error).toBe(NOT_FOUND);
    expect((await sendJson(s.owner, 'PUT', `${path(selfRegistered)}/password`, { password: 'Khac12345' }, s.ws)).status).toBe(404);
    // Account created by another workspace.
    expect((await sendJson(s.owner, 'PATCH', path(foreign.body.userId as number), { disabled: true }, s.ws)).status).toBe(404);
    // The owner of a workspace and the caller: make the owner's account managed by the same workspace to reach the 400.
    const ownerId = await userId(s.owner);
    await env.DB.prepare('INSERT INTO workspace_managed_accounts (user_id, workspace_id, created_by, created_at) VALUES (?, ?, ?, ?)')
      .bind(ownerId, s.ws, ownerId, new Date().toISOString()).run();
    expect((await sendJson(s.owner, 'PATCH', path(ownerId), { disabled: true }, s.ws)).body.error).toBe(NOT_ALLOWED);
    expect((await sendJson(s.owner, 'PUT', `${path(ownerId)}/password`, { password: 'Khac12345' }, s.ws)).status).toBe(400);
    expect(own.status).toBe(201);
  });
});
