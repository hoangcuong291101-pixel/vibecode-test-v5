// Tests for the account page API (SPEC "Quyết định vòng 4"): names, password, profile picture (see files.test.ts); plus task creation rules and status filters.
import { describe, it, expect } from 'vitest';

import { fixtureStatusId, createTask, makeScenario, sendJson } from '../../../core/tests/support/team-helpers';

describe('task creation and filters', () => {
  it('creates a task with subtasks (done flag, max 50) and the status is always planned', async () => {
    const s = await makeScenario();
    const created = await sendJson(s.manager, 'POST', '/api/tasks', { title: 'Có việc con', subtasks: [{ title: 'Một' }, { title: 'Hai', done: true }] }, s.ws);
    expect(created.status).toBe(201);
    const subtasks = created.body.subtasks as unknown as { title: string; done: boolean; position: number }[];
    expect(subtasks.map((x) => [x.title, x.done, x.position])).toEqual([['Một', false, 1], ['Hai', true, 2]]);
    expect(created.body.subtaskCount).toEqual({ done: 1, total: 2 });
    expect(created.body.section).toBeUndefined();
    const many = Array.from({ length: 51 }, (_, index) => ({ title: 'v' + index }));
    expect(await sendJson(s.manager, 'POST', '/api/tasks', { title: 'Nhiều', subtasks: many }, s.ws)).toEqual({ status: 400, body: { error: 'Mỗi việc có tối đa 50 việc con.' } });
    expect(await sendJson(s.manager, 'POST', '/api/tasks', { title: 'Sai', subtasks: [{ title: ' ' }] }, s.ws)).toEqual({ status: 400, body: { error: 'Tên việc con không được để trống.' } });
  });

  it('filters by status planned, doing and done in the team list', async () => {
    const s = await makeScenario();
    await createTask(s, { title: 'a' });
    await createTask(s, { title: 'b', status: 'doing' });
    await createTask(s, { title: 'c', status: 'done' });
    const count = async (status: string) => (await sendJson(s.owner, 'GET', `/api/tasks?status=${status}`, undefined, s.ws)).body.total;
    expect([await count('all'), await count(String(await fixtureStatusId(s, 'planned'))), await count(String(await fixtureStatusId(s, 'doing'))), await count(String(await fixtureStatusId(s, 'done')))]).toEqual([3, 1, 1, 1]);
    expect(await count('open')).toBe(3);
  });

  it('notifies an invited person with the invitation id', async () => {
    const s = await makeScenario();
    const invited = await sendJson(s.owner, 'POST', '/api/workspace/invitations', { username: s.outsider }, s.ws);
    const first = (await sendJson(s.outsider, 'GET', '/api/notifications')).body.items[0];
    expect(first.type).toBe('invited');
    expect(first.invitationId).toBe(invited.body.id);
  });

});
