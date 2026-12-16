// Layer 2: search terms on the three endpoints and list filters (task-checklist; notes search is covered with them).
import { describe, expect, it } from 'vitest';
import { fixtureStatusId, createTask, makeScenario, sendJson, userId } from '../../../core/tests/support/team-helpers';
import { times } from '../../../core/tests/support/example-helpers';
import { addDays, todayInVietnam } from '../../../core/utils/dates';

const TERM_LONG = 'Từ khoá tìm kiếm tối đa 100 ký tự.';

const q = (term: string) => encodeURIComponent(term);

describe('search terms on the three endpoints', () => {
  it('accents or not give the same result; 100 code points accepted; 101 after trim refused; empty means no text filter', async () => {
    const s = await makeScenario();
    await createTask(s, { title: 'Treo băng rôn' });
    await createTask(s, { title: 'Việc khác' });
    await sendJson(s.owner, 'POST', '/api/notes', { title: 'Mua băng rôn' });
    await sendJson(s.owner, 'POST', '/api/notes', { title: 'Ghi chú khác' });
    const global = (term: string) => sendJson(s.owner, 'GET', `/api/search?q=${q(term)}`);
    const team = (term: string) => sendJson(s.owner, 'GET', `/api/tasks?q=${q(term)}`, undefined, s.ws);
    const notes = (term: string) => sendJson(s.owner, 'GET', `/api/notes?q=${q(term)}`);

    for (const term of [' băng rôn ', 'bang ron', 'BĂNG RÔN']) {
      expect((await global(term)).body.total, term).toBe(1);
      expect((await team(term)).body.total, term).toBe(1);
      expect((await notes(term)).body.items, term).toHaveLength(1);
    }
    for (const term of [times('🧪', 100), ` ${times('x', 100)} `]) {
      expect((await global(term)).status).toBe(200);
      expect((await team(term)).status).toBe(200);
      expect((await notes(term)).status).toBe(200);
    }
    for (const term of [times('x', 101), times('🧪', 101)]) {
      for (const response of [await global(term), await team(term), await notes(term)]) {
        expect({ status: response.status, body: response.body }).toEqual({ status: 400, body: { error: TERM_LONG } });
      }
    }
    for (const term of ['', '   ']) {
      expect((await global(term)).body).toMatchObject({ items: [], total: 0, page: 1 });
      expect((await team(term)).body.total).toBe(2);
      expect((await notes(term)).body.items).toHaveLength(2);
    }
    expect((await sendJson(s.owner, 'GET', '/api/search')).body.total).toBe(0);
  });
});

describe('list filters fall back instead of failing', () => {
  it('status, ids, me/none, due, sort, view and page', async () => {
    const s = await makeScenario();
    const member = await userId(s.member);
    const today = todayInVietnam();
    await createTask(s, { title: 'Quá hạn', dueDate: addDays(today, -1), priority: 'high', assigneeId: member });
    await createTask(s, { title: 'Xong', status: 'done', assigneeId: member });
    await createTask(s, { title: 'Chưa giao', priority: 'low' });
    const team = async (query: string) => (await sendJson(s.owner, 'GET', `/api/tasks?${query}`, undefined, s.ws)).body;

    expect((await team(`status=${await fixtureStatusId(s, 'done')}`)).total).toBe(1);
    for (const query of ['status=other', 'priority=other', '', 'status=', 'assignee=-1', 'assignee=abc', 'due=unknown', 'sort=unknown', 'page=0', 'page=abc']) {
      expect((await team(query)).total, query).toBe(3);
    }
    expect((await team(`assignee=${member}`)).total).toBe(2);
    expect((await team('assignee=none')).total).toBe(1);
    expect((await team('assignee=me')).total).toBe(0);
    expect((await team('due=overdue')).total).toBe(1);
    expect((await team('sort=newest')).items[0].title).toBe('Chưa giao');
    expect((await team('page=2')).page).toBe(2);
    expect((await team('page=abc')).page).toBe(1);

    const mine = async (query: string) => (await sendJson(s.member, 'GET', `/api/my-tasks?${query}`)).body;
    expect((await mine('view=due')).groups).toBeDefined();
    for (const query of ['view=unknown', 'view=', '']) expect((await mine(query)).items, query).toHaveLength(2);
    expect((await mine(`team=${s.ws}`)).total).toBe(2);
    for (const query of ['team=-1', 'team=abc', 'status=other', 'priority=other']) expect((await mine(query)).total, query).toBe(2);
    expect((await mine(`status=${await fixtureStatusId(s, 'done')}`)).total).toBe(1);
    const search = async (query: string) => (await sendJson(s.member, 'GET', `/api/search?q=${q('qua han')}&${query}`)).body;
    expect((await search('status=other')).total).toBe(1);
    expect((await search(`status=${await fixtureStatusId(s, 'done')}`)).total).toBe(0);
    expect((await search('page=0')).page).toBe(1);
  });
});
