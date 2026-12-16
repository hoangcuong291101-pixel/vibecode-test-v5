import { describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { createShopScenario, sendJson, uniqueName } from '../../../core/tests/support/workspace-helpers';

describe('shop-invites', () => {
  it('R1 R2 R3: joining with open code adds member; wrong/replaced code gives 404; renew invalidates old code', async () => {
    const { ws, owner } = await createShopScenario();
    const inv = await sendJson(owner, 'GET', '/api/workspace/invite', undefined, ws);
    expect(inv.status).toBe(200);
    const oldCode = String(inv.body.code);

    const newUser = uniqueName('new');
    const join1 = await sendJson(newUser, 'POST', `/api/invites/${oldCode.toLowerCase()}/join`);
    expect(join1.status).toBe(200);
    const join2 = await sendJson(newUser, 'POST', `/api/invites/${oldCode}/join`);
    expect(join2.status).toBe(200);

    const bad = await sendJson(newUser, 'POST', '/api/invites/ZZZZ9999/join');
    expect(bad.status).toBe(404);
    expect(bad.body.error).toBe('Mã mời không đúng hoặc đã hết hạn.');

    const renewed = await sendJson(owner, 'POST', '/api/workspace/invite', {}, ws);
    expect(renewed.status).toBe(200);
    expect(renewed.body.code).not.toBe(oldCode);

    const retryOld = await sendJson(uniqueName('u2'), 'POST', `/api/invites/${oldCode}/join`);
    expect(retryOld.status).toBe(404);
  });

  it('R1: member cannot read/renew invite (403); owner can remove member -> 403 no-workspace', async () => {
    const { ws, owner, member } = await createShopScenario();
    const readAsMember = await sendJson(member, 'GET', '/api/workspace/invite', undefined, ws);
    expect(readAsMember.status).toBe(403);
    const renewAsMember = await sendJson(member, 'POST', '/api/workspace/invite', {}, ws);
    expect(renewAsMember.status).toBe(403);

    const members = await sendJson(owner, 'GET', '/api/workspace/members', undefined, ws);
    const memberRow = members.body.items.find((m) => m.role === 'member');
    expect(memberRow).toBeDefined();

    const del = await sendJson(owner, 'DELETE', `/api/workspace/members/${memberRow!.userId}`, undefined, ws);
    expect(del.status).toBe(200);

    const after = await sendJson(member, 'GET', '/api/workspace', undefined, ws);
    expect(after.status).toBe(403);
    expect(after.body.code).toBe('no-workspace');
  });

  it('R2 R3: GET /api/invites/:code inspects invite & alreadyMember flag', async () => {
    const { ws, owner, member, outsider } = await createShopScenario();
    const inv = await sendJson(owner, 'GET', '/api/workspace/invite', undefined, ws);
    const code = String(inv.body.code);

    const asMember = await sendJson(member, 'GET', `/api/invites/${code}`);
    expect(asMember.status).toBe(200);
    expect(asMember.body.alreadyMember).toBe(true);

    const asOutsider = await sendJson(outsider, 'GET', `/api/invites/${code}`);
    expect(asOutsider.status).toBe(200);
    expect(asOutsider.body.alreadyMember).toBe(false);

    const bad = await sendJson(outsider, 'GET', '/api/invites/ZZZZ9999');
    expect(bad.status).toBe(404);
  });

  it('R5: invite routes need a session', async () => {
    expect((await callApiAnonymous('/api/invites/ABCD2345')).status).toBe(401);
    expect((await callApiAnonymous('/api/invites/ABCD2345/join', { method: 'POST' })).status).toBe(401);
    expect((await callApiAnonymous('/api/workspace/invite')).status).toBe(401);
  });

  it('R2: a code in the wrong shape is 404 and a body other than {} is 400', async () => {
    const { ws, owner, outsider } = await createShopScenario();
    const short = await sendJson(outsider, 'POST', '/api/invites/ABCD/join');
    expect(short.status).toBe(404);
    expect(short.body.error).toBe('Mã mời không đúng hoặc đã hết hạn.');
    const code = String((await sendJson(owner, 'GET', '/api/workspace/invite', undefined, ws)).body.code);
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
    const again = await sendJson(owner, 'GET', '/api/workspace/invite', undefined, ws);
    expect(again.body.code).toBe(code);
    const junk = await sendJson(outsider, 'POST', `/api/invites/${code}/join`, { workspaceId: ws });
    expect(junk.status).toBe(400);
    expect((await sendJson(owner, 'GET', '/api/workspace/members', undefined, ws)).body.items).toHaveLength(2);
  });

  it('R3: a person who joins by code is a staff member and the owner keeps the owner role', async () => {
    const { ws, owner } = await createShopScenario();
    const code = String((await sendJson(owner, 'GET', '/api/workspace/invite', undefined, ws)).body.code);
    const newcomer = uniqueName('nv');
    const joined = await sendJson(newcomer, 'POST', `/api/invites/${code}/join`);
    expect(joined.status).toBe(200);
    expect(joined.body.workspace).toMatchObject({ id: ws, role: 'member' });
    const ownerJoin = await sendJson(owner, 'POST', `/api/invites/${code}/join`);
    expect(ownerJoin.status).toBe(200);
    expect(ownerJoin.body.workspace).toMatchObject({ id: ws, role: 'owner' });
  });

  it('R4: at most 20 shops per person and 50 members per shop', async () => {
    const { ws, owner } = await createShopScenario();
    const code = String((await sendJson(owner, 'GET', '/api/workspace/invite', undefined, ws)).body.code);

    const busy = uniqueName('busy');
    for (let i = 0; i < 20; i++) {
      expect((await sendJson(busy, 'POST', '/api/workspaces', { name: `Shop ${i}` })).status).toBe(201);
    }
    const tooMany = await sendJson(busy, 'POST', `/api/invites/${code}/join`);
    expect(tooMany.status).toBe(400);
    expect(tooMany.body.error).toBe('Bạn đã ở trong tối đa 20 cửa hàng.');

    // The scenario has 2 members; fill the shop up to 50 with stored accounts.
    const now = new Date().toISOString();
    for (let i = 0; i < 48; i++) {
      const user = await env.DB.prepare(
        `INSERT INTO users (username, display_name, password_hash, password_salt, password_iterations, created_at)
         VALUES (?, 'Nhân viên', 'x', 'x', 1, ?) RETURNING id`,
      ).bind(uniqueName('fill'), now).first<{ id: number }>();
      await env.DB.prepare("INSERT INTO workspace_members (workspace_id, user_id, role, joined_at) VALUES (?, ?, 'member', ?)")
        .bind(ws, user!.id, now).run();
    }
    const full = await sendJson(uniqueName('late'), 'POST', `/api/invites/${code}/join`);
    expect(full.status).toBe(400);
    expect(full.body.error).toBe('Cửa hàng đã đủ 50 thành viên.');
  });

  it('R6: only the Nhân viên role can be given; manager is refused for new accounts and role changes', async () => {
    const { ws, owner } = await createShopScenario();
    const account = (role: string) =>
      sendJson(owner, 'POST', '/api/workspace/accounts', { username: uniqueName('acc'), displayName: 'Nhân Viên', password: 'Matkhau123', role }, ws);
    const refused = await account('manager');
    expect(refused.status).toBe(400);
    expect(refused.body.error).toBe('Vai trò không hợp lệ.');
    const created = await account('member');
    expect(created.status).toBe(201);
    const promote = await sendJson(owner, 'PATCH', `/api/workspace/members/${created.body.userId}`, { role: 'manager' }, ws);
    expect(promote.status).toBe(400);
  });
});
