import { describe, expect, it } from 'vitest';
import { request } from '../../../core/tests/support/helpers';
import { createTask, makeScenario, sendJson, uniqueName, userId } from '../../../core/tests/support/team-helpers';

const PATH = '/api/workspace/statuses';

describe('workspace statuses', () => {
  it('R2 manages statuses per workspace and uses the selected default for new tasks', async () => {
    const s = await makeScenario();
    const initial = await sendJson(s.member, 'GET', PATH, undefined, s.ws);
    expect(initial.body.items).toHaveLength(1);
    expect((await sendJson(s.member, 'POST', PATH, { name: 'Chờ', color: 'blue' }, s.ws)).status).toBe(403);
    const bad = await sendJson(s.manager, 'POST', PATH, { name: ' ', color: 'blue' }, s.ws);
    expect(bad).toEqual({ status: 400, body: { error: 'Nhập tên trạng thái.' } });
    const added = await sendJson(s.manager, 'POST', PATH, { name: 'Chờ duyệt', color: 'teal' }, s.ws);
    expect(added.status).toBe(201);
    expect((await sendJson(s.manager, 'POST', PATH, { name: 'CHO DUYET', color: 'red' }, s.ws)).status).toBe(409);
    const addedPath = `${PATH}/${added.body.id}`;
    expect((await sendJson(s.manager, 'PATCH', addedPath, { isDefault: true }, s.ws)).body.isDefault).toBe(true);
    const task = await createTask(s, { assigneeId: await userId(s.member) });
    expect(task.taskStatus).toMatchObject({ id: added.body.id, name: 'Chờ duyệt', color: 'teal' });
    expect((await sendJson(s.manager, 'DELETE', addedPath, undefined, s.ws)).status).toBe(409);
    expect((await sendJson(s.member, 'PATCH', `/api/tasks/${task.id}`, { statusId: 9999999 }, s.ws)).body.error).toBe('Trạng thái không hợp lệ.');
    const existing = (initial.body.items as { id: number }[])[0];
    const moved = await sendJson(s.member, 'PATCH', `/api/tasks/${task.id}`, { statusId: existing.id }, s.ws);
    expect(moved.body.taskStatus).toMatchObject({ id: existing.id });
    const board = await sendJson(s.member, 'GET', `/api/my-tasks?view=kanban&team=${s.ws}`);
    expect(board.body.columns).toEqual([
      expect.objectContaining({ status: expect.objectContaining({ id: existing.id }), count: 1 }),
      expect.objectContaining({ status: expect.objectContaining({ id: added.body.id }), count: 0 }),
    ]);
  });

  it('requires authentication and masks usage count for members', async () => {
    const unauth = await request(PATH);
    expect(unauth.status).toBe(401);

    const s = await makeScenario();
    await createTask(s, { assigneeId: await userId(s.member) });
    const asMember = await sendJson(s.member, 'GET', PATH, undefined, s.ws);
    expect(asMember.status).toBe(200);
    expect(asMember.body.items[0].usage).toBe(0);

    const asManager = await sendJson(s.manager, 'GET', PATH, undefined, s.ws);
    expect(asManager.status).toBe(200);
    expect(asManager.body.items[0].usage).toBe(1);
  });

  it('enforces 20-status limit per workspace', async () => {
    const s = await makeScenario();
    const initial = await sendJson(s.owner, 'GET', PATH, undefined, s.ws);
    const existingCount = (initial.body.items as unknown[]).length;

    for (let i = existingCount; i < 20; i += 1) {
      const created = await sendJson(s.owner, 'POST', PATH, { name: `Trạng thái ${i}`, color: 'blue' }, s.ws);
      expect(created.status).toBe(201);
    }

    const overflow = await sendJson(s.owner, 'POST', PATH, { name: 'Trạng thái 21', color: 'green' }, s.ws);
    expect(overflow).toEqual({ status: 409, body: { error: 'Nhóm đã có tối đa 20 trạng thái.' } });
  });

  it('updates status name and color, validates input, and isolates across workspaces', async () => {
    const s = await makeScenario();
    const s2 = await makeScenario();
    const otherStatusId = (await sendJson(s2.owner, 'GET', PATH, undefined, s2.ws)).body.items[0].id;

    const first = (await sendJson(s.owner, 'GET', PATH, undefined, s.ws)).body.items[0];
    const second = await sendJson(s.owner, 'POST', PATH, { name: 'Đang kiểm', color: 'orange' }, s.ws);
    expect(second.status).toBe(201);
    const secondPath = `${PATH}/${second.body.id}`;

    expect((await sendJson(s.member, 'PATCH', secondPath, { name: 'X' }, s.ws)).status).toBe(403);

    const renamed = await sendJson(s.manager, 'PATCH', secondPath, { name: '  Hoàn tất  ', color: 'green' }, s.ws);
    expect(renamed.status).toBe(200);
    expect(renamed.body).toMatchObject({ id: second.body.id, name: 'Hoàn tất', color: 'green' });

    const dup = await sendJson(s.manager, 'PATCH', secondPath, { name: String(first.name).toUpperCase() }, s.ws);
    expect(dup).toEqual({ status: 409, body: { error: 'Đã có trạng thái tên này.' } });

    const emptyUpdate = await sendJson(s.manager, 'PATCH', secondPath, {}, s.ws);
    expect(emptyUpdate.status).toBe(400);

    const badName = await sendJson(s.manager, 'PATCH', secondPath, { name: '   ' }, s.ws);
    expect(badName).toEqual({ status: 400, body: { error: 'Nhập tên trạng thái.' } });

    const longName = await sendJson(s.manager, 'PATCH', secondPath, { name: 'a'.repeat(41) }, s.ws);
    expect(longName).toEqual({ status: 400, body: { error: 'Tên trạng thái tối đa 40 ký tự.' } });

    const badColor = await sendJson(s.manager, 'PATCH', secondPath, { color: 'pink' }, s.ws);
    expect(badColor).toEqual({ status: 400, body: { error: 'Màu trạng thái không hợp lệ.' } });

    const badDefault = await sendJson(s.manager, 'PATCH', secondPath, { isDefault: false }, s.ws);
    expect(badDefault.status).toBe(400);

    expect((await sendJson(s.manager, 'PATCH', `${PATH}/999999`, { name: 'X' }, s.ws)).status).toBe(404);
    expect((await sendJson(s.manager, 'PATCH', `${PATH}/abc`, { name: 'X' }, s.ws)).status).toBe(404);
    expect((await sendJson(s.manager, 'PATCH', `${PATH}/${otherStatusId}`, { name: 'X' }, s.ws)).status).toBe(404);
  });

  it('deletes unused status and distinguishes default vs in-use 409 errors', async () => {
    const s = await makeScenario();
    const s2 = await makeScenario();
    const otherStatusId = (await sendJson(s2.owner, 'GET', PATH, undefined, s2.ws)).body.items[0].id;

    const initial = (await sendJson(s.owner, 'GET', PATH, undefined, s.ws)).body.items[0];
    const extra = await sendJson(s.owner, 'POST', PATH, { name: uniqueName('st'), color: 'purple' }, s.ws);
    expect(extra.status).toBe(201);
    const extraPath = `${PATH}/${extra.body.id}`;

    // Member forbidden
    expect((await sendJson(s.member, 'DELETE', extraPath, undefined, s.ws)).status).toBe(403);

    // 404 for non-existent or other workspace
    expect((await sendJson(s.owner, 'DELETE', `${PATH}/999999`, undefined, s.ws)).status).toBe(404);
    expect((await sendJson(s.owner, 'DELETE', `${PATH}/${otherStatusId}`, undefined, s.ws)).status).toBe(404);

    // Default status cannot be deleted
    const delDefault = await sendJson(s.owner, 'DELETE', `${PATH}/${initial.id}`, undefined, s.ws);
    expect(delDefault).toEqual({
      status: 409,
      body: { error: 'Hãy chọn trạng thái mặc định khác trước khi xoá.' },
    });

    // Non-default status that is used by a task cannot be deleted
    const task = await createTask(s, { assigneeId: await userId(s.member) });
    await sendJson(s.owner, 'PATCH', `/api/tasks/${task.id}`, { statusId: extra.body.id }, s.ws);
    const delInUse = await sendJson(s.owner, 'DELETE', extraPath, undefined, s.ws);
    expect(delInUse).toEqual({
      status: 409,
      body: { error: 'Trạng thái này đang được dùng.' },
    });

    // Move task back to initial status -> extra becomes unused -> delete succeeds (200)
    await sendJson(s.owner, 'PATCH', `/api/tasks/${task.id}`, { statusId: initial.id }, s.ws);
    const delSuccess = await sendJson(s.owner, 'DELETE', extraPath, undefined, s.ws);
    expect(delSuccess).toEqual({ status: 200, body: { ok: true } });
    expect((await sendJson(s.owner, 'GET', PATH, undefined, s.ws)).body.items).toHaveLength(1);
  });
});
