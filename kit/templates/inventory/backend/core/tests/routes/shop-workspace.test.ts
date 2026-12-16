import { describe, expect, it } from 'vitest';
import { callApiAnonymous } from '../support/helpers';
import { createShopScenario, sendJson, uniqueName } from '../support/workspace-helpers';

describe('shop workspace (team-workspace with shop roles)', () => {
  it('shop workspace: unauthenticated requests return 401', async () => {
    expect((await callApiAnonymous('/api/workspaces')).status).toBe(401);
    expect((await callApiAnonymous('/api/workspace')).status).toBe(401);
  });

  it('shop workspace: creating a workspace makes the creator its owner and returns it in GET /api/workspaces', async () => {
    const owner = uniqueName('u');
    const created = await sendJson(owner, 'POST', '/api/workspaces', { name: 'Tạp hoá Bình Minh' });
    expect(created.status).toBe(201);
    expect(created.body.role).toBe('owner');

    const list = await sendJson(owner, 'GET', '/api/workspaces');
    expect(list.status).toBe(200);
    expect(list.body.items).toHaveLength(1);
    expect(list.body.items[0].role).toBe('owner');
    expect(list.body.items[0].name).toBe('Tạp hoá Bình Minh');
  });

  it('shop workspace: scoped route without header, bad value, or non-member gives 403 no-workspace', async () => {
    const { ws, outsider } = await createShopScenario();
    const missing = await sendJson(outsider, 'GET', '/api/workspace');
    expect(missing.status).toBe(403);
    expect(missing.body.code).toBe('no-workspace');

    const bad = await sendJson(outsider, 'GET', '/api/workspace', undefined, 0);
    expect(bad.status).toBe(403);
    expect(bad.body.code).toBe('no-workspace');

    const foreign = await sendJson(outsider, 'GET', '/api/workspace', undefined, ws);
    expect(foreign.status).toBe(403);
    expect(foreign.body.code).toBe('no-workspace');
  });

  it('shop workspace: PATCH /api/workspace, transfer-ownership, and DELETE /api/workspace enforce owner role & validation', async () => {
    const { ws, owner, member } = await createShopScenario();

    const mPatch = await sendJson(member, 'PATCH', '/api/workspace', { name: 'Hack' }, ws);
    expect(mPatch.status).toBe(403);

    const oPatch = await sendJson(owner, 'PATCH', '/api/workspace', { name: 'Tạp hoá Mới', color: 'teal' }, ws);
    expect(oPatch.status).toBe(200);
    expect(oPatch.body.name).toBe('Tạp hoá Mới');
    expect(oPatch.body.color).toBe('teal');

    const members = await sendJson(owner, 'GET', '/api/workspace/members', undefined, ws);
    const memberRow = members.body.items.find((m) => m.role === 'member');
    expect(memberRow).toBeDefined();

    // Member cannot transfer ownership
    const mTransfer = await sendJson(
      member,
      'POST',
      '/api/workspace/transfer-ownership',
      { userId: memberRow!.userId },
      ws,
    );
    expect(mTransfer.status).toBe(403);

    // Transfer to unknown user -> 404
    const badTransfer = await sendJson(owner, 'POST', '/api/workspace/transfer-ownership', { userId: 999999 }, ws);
    expect(badTransfer.status).toBe(404);

    // Owner transfers to member -> roles swap
    const okTransfer = await sendJson(
      owner,
      'POST',
      '/api/workspace/transfer-ownership',
      { userId: memberRow!.userId },
      ws,
    );
    expect(okTransfer.status).toBe(200);

    const wsAsOldOwner = await sendJson(owner, 'GET', '/api/workspace', undefined, ws);
    expect(wsAsOldOwner.body.role).toBe('member');
    const wsAsNewOwner = await sendJson(member, 'GET', '/api/workspace', undefined, ws);
    expect(wsAsNewOwner.body.role).toBe('owner');

    // Old owner (now member) cannot delete workspace
    const oldDel = await sendJson(owner, 'DELETE', '/api/workspace', { confirmName: 'Tạp hoá Mới' }, ws);
    expect(oldDel.status).toBe(403);

    // Wrong confirmName -> 400
    const badDel = await sendJson(member, 'DELETE', '/api/workspace', { confirmName: 'Sai tên' }, ws);
    expect(badDel.status).toBe(400);

    // New owner deletes workspace
    const okDel = await sendJson(member, 'DELETE', '/api/workspace', { confirmName: 'Tạp hoá Mới' }, ws);
    expect(okDel.status).toBe(200);

    const afterDel = await sendJson(member, 'GET', '/api/workspace', undefined, ws);
    expect(afterDel.status).toBe(403);
  });
});
