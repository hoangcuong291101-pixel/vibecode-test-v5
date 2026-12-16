import { describe, expect, it } from 'vitest';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { callApi } from '../../../core/tests/support/auth-helpers';
import { createHrScenario, sendJson, uniqueName } from '../../../core/tests/support/hr-helpers';

const PNG_BYTES = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x00]);

describe('workspace, members, invites, files, avatar, and cross-workspace isolation', () => {
  it('supports GET/PATCH/DELETE /api/workspace, member role changes, transfer ownership, and invite codes', async () => {
    const s = await createHrScenario();
    const members = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const adminId = members.body.items.find((m) => m.username === s.admin)!.userId as number;
    const recId = members.body.items.find((m) => m.username === s.recruiter)!.userId as number;

    // GET /api/workspace
    const wsGet = await sendJson(s.owner, 'GET', '/api/workspace', undefined, s.ws);
    expect(wsGet.status).toBe(200);
    expect(wsGet.body.id).toBe(s.ws);

    // PATCH /api/workspace (admin ok, recruiter 403)
    expect((await sendJson(s.recruiter, 'PATCH', '/api/workspace', { name: 'Nope' }, s.ws)).status).toBe(403);
    const wsUpd = await sendJson(s.admin, 'PATCH', '/api/workspace', { name: 'Hoa Sen Updated', color: 'teal' }, s.ws);
    expect(wsUpd.status).toBe(200);
    expect(wsUpd.body.name).toBe('Hoa Sen Updated');

    // Invite codes: GET, POST, GET /api/invites/:code, DELETE
    const inv = await sendJson(s.owner, 'POST', '/api/workspace/invite-codes', { role: 'interviewer' }, s.ws);
    expect(inv.status).toBe(201);
    const code = inv.body.code as string;

    const invList = await sendJson(s.owner, 'GET', '/api/workspace/invite-codes', undefined, s.ws);
    expect(invList.status).toBe(200);
    expect(invList.body.items.some((i) => i.code === code)).toBe(true);

    const invPublic = await callApiAnonymous(`/api/invites/${code}`);
    expect(invPublic.status).toBe(200);
    expect(((await invPublic.json()) as { workspaceName: string }).workspaceName).toBe('Hoa Sen Updated');

    expect((await sendJson(s.owner, 'DELETE', `/api/workspace/invite-codes/${inv.body.id}`, undefined, s.ws)).status).toBe(200);
    expect((await callApiAnonymous(`/api/invites/${code}`)).status).toBe(404);

    expect((await sendJson(s.outsider, 'POST', `/api/invites/${code}/join`)).status).toBe(404);

    // Change member role & remove member
    const chRole = await sendJson(s.admin, 'PATCH', `/api/workspace/members/${recId}`, { role: 'admin' }, s.ws);
    expect(chRole.status).toBe(200);
    expect(chRole.body.role).toBe('admin');

    expect((await sendJson(s.admin, 'DELETE', `/api/workspace/members/${recId}`, undefined, s.ws)).status).toBe(200);

    // Transfer ownership to admin, then admin (now owner) deletes workspace
    expect((await sendJson(s.admin, 'POST', '/api/workspace/transfer-ownership', { userId: adminId }, s.ws)).status).toBe(403);
    expect((await sendJson(s.owner, 'POST', '/api/workspace/transfer-ownership', { userId: adminId }, s.ws)).status).toBe(200);

    // Wrong confirmName -> 400; exact confirmName by new owner -> 200
    expect((await sendJson(s.admin, 'DELETE', '/api/workspace', { confirmName: 'Wrong' }, s.ws)).status).toBe(400);
    expect((await sendJson(s.admin, 'DELETE', '/api/workspace', { confirmName: 'Hoa Sen Updated' }, s.ws)).status).toBe(200);
  });

  it('supports POST /api/uploads, GET/DELETE /api/files and PUT/DELETE /api/account/avatar', async () => {
    const s = await createHrScenario();
    const form = new FormData();
    form.set('purpose', 'avatar');
    form.set('file', new File([PNG_BYTES], 'avatar.png', { type: 'image/png' }));

    const upload = await callApi('/api/uploads', { method: 'POST', body: form }, s.owner);
    expect(upload.status).toBe(201);
    const uploaded = (await upload.json()) as { id: number; url: string };
    expect(uploaded.url).toBe(`/api/files/${uploaded.id}`);

    const fetched = await callApi(`/api/files/${uploaded.id}`, { method: 'GET' }, s.owner);
    expect(fetched.status).toBe(200);
    expect(fetched.headers.get('content-type')).toBe('image/png');

    const setAv = await sendJson(s.owner, 'PUT', '/api/account/avatar', { fileId: uploaded.id });
    expect(setAv.status).toBe(200);

    const rmAv = await sendJson(s.owner, 'DELETE', '/api/account/avatar');
    expect(rmAv.status).toBe(200);

    // Upload another file and delete it via workspace-scoped DELETE /api/files/:id
    const form2 = new FormData();
    form2.set('purpose', 'avatar');
    form2.set('file', new File([PNG_BYTES], 'temp.png', { type: 'image/png' }));
    const upload2 = await callApi('/api/uploads', { method: 'POST', body: form2 }, s.owner);
    const up2 = (await upload2.json()) as { id: number };
    expect((await sendJson(s.owner, 'DELETE', `/api/files/${up2.id}`, undefined, s.ws)).status).toBe(200);
  });

  it('enforces 401 without cookie and 403/404 cross-workspace isolation', async () => {
    const s = await createHrScenario();
    const otherUser = uniqueName('ws2');
    const ws2 = await sendJson(otherUser, 'POST', '/api/workspaces', { name: 'Other Corp', color: 'green' });
    const ws2Id = ws2.body.id;

    // 401 without session cookie
    expect((await callApiAnonymous('/api/workspaces')).status).toBe(401);
    expect((await callApiAnonymous('/api/jobs', { headers: { 'X-Workspace-Id': String(s.ws) } })).status).toBe(401);

    // 403 when user is not a member of X-Workspace-Id
    expect((await sendJson(otherUser, 'GET', '/api/jobs', undefined, s.ws)).status).toBe(403);
    expect((await sendJson(s.owner, 'GET', '/api/departments', undefined, ws2Id)).status).toBe(403);

    // Cross-workspace resource ID returns 404
    const ws2Depts = await sendJson(otherUser, 'GET', '/api/departments', undefined, ws2Id);
    const ws2DeptId = ws2Depts.body.items[0].id;
    expect((await sendJson(s.owner, 'PATCH', `/api/departments/${ws2DeptId}`, { name: 'Hack', color: 'red' }, s.ws)).status).toBe(404);
  });
});
