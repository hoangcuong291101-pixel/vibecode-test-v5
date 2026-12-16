// Layer 2: every row of template_dev/features/task-assign.md "Examples" through /api/tasks and /api/subtasks.
import { describe, expect, it } from 'vitest';
import { fixtureStatusId, createTask, makeScenario, sendJson, userId } from '../../../core/tests/support/team-helpers';
import { INVALID, UPDATE_EMPTY, expectError, expectNotAnObjectRefused, times } from '../../../core/tests/support/example-helpers';

const TITLE_EMPTY = 'Tiêu đề không được để trống.';
const TITLE_LONG = 'Tiêu đề tối đa 200 ký tự.';
const DESCRIPTION_LONG = 'Mô tả tối đa 5000 ký tự.';
const DUE_BAD = 'Hạn chót không hợp lệ.';
const STATUS_BAD = 'Trạng thái không hợp lệ.';
const ASSIGNEE_BAD = 'Người được giao không còn ở trong nhóm.';
const SUB_EMPTY = 'Tên việc con không được để trống.';
const SUB_LONG = 'Tên việc con tối đa 200 ký tự.';
const TOO_MANY = 'Mỗi việc có tối đa 50 việc con.';

const subtaskItems = (count: number) => Array.from({ length: count }, (_, index) => ({ title: `Con ${index}` }));

describe('task fields on create and edit', () => {
  it('R1 accepted rows are stored as the feature says', async () => {
    const s = await makeScenario();
    const created = await sendJson(s.owner, 'POST', '/api/tasks', { title: ' A ', description: '  dòng 1\ndòng 2  ' }, s.ws);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ title: 'A', description: 'dòng 1\ndòng 2', taskStatus: { name: 'Chưa bắt đầu' }, dueDate: null });
    const id = created.body.id;
    const statusId = await fixtureStatusId(s, 'doing');
    const accepted: [Record<string, unknown>, Record<string, unknown>][] = [
      [{ title: times('🌱', 200) }, { title: times('🌱', 200) }],
      [{ title: '<b>qa</b>\tA' }, { title: '<b>qa</b>\tA' }],
      [{ description: '' }, { description: '' }],
      [{ description: times('🌱', 5000) }, { description: times('🌱', 5000) }],
      [{ dueDate: '2000-01-01' }, { dueDate: '2000-01-01' }],
      [{ dueDate: '2028-02-29' }, { dueDate: '2028-02-29' }],
      [{ dueDate: '2100-12-31' }, { dueDate: '2100-12-31' }],
      [{ dueDate: null }, { dueDate: null }],
      [{ statusId }, { statusId }],
      [{ assigneeId: await userId(s.member) }, { assigneeId: await userId(s.member) }],
      [{ assigneeId: await userId(s.owner) }, { assigneeId: await userId(s.owner) }],
      [{ assigneeId: null }, { assigneeId: null }],
    ];
    for (const [input, stored] of accepted) {
      const response = await sendJson(s.owner, 'PATCH', `/api/tasks/${id}`, input, s.ws);
      expect(response.status, JSON.stringify(input).slice(0, 60)).toBe(200);
      expect(response.body).toMatchObject(stored);
    }
    for (const dueDate of ['2000-01-01', '2028-02-29', '2100-12-31']) {
      expect((await sendJson(s.owner, 'POST', '/api/tasks', { title: 'Hạn', dueDate }, s.ws)).body.dueDate).toBe(dueDate);
    }
    const ignoredStatus = await sendJson(s.owner, 'POST', '/api/tasks', { title: 'Mới', status: 'done' }, s.ws);
    expect(ignoredStatus.body.statusId).toBe(await fixtureStatusId(s, 'planned'));
  });

  it('refused rows give their exact sentence on create and on edit, and change nothing', async () => {
    const s = await makeScenario();
    const task = await createTask(s, { title: 'Gốc' });
    const other = await makeScenario();
    const outsider = await userId(other.owner);
    const rows: [Record<string, unknown>, string][] = [
      ...['', '   ', '\t\n', 5, null].map((title): [Record<string, unknown>, string] => [{ title }, TITLE_EMPTY]),
      [{ title: times('🌱', 201) }, TITLE_LONG],
      [{ description: times('🌱', 5001) }, DESCRIPTION_LONG],
      ...[1, null, ['a']].map((description): [Record<string, unknown>, string] => [{ description }, INVALID]),
      ...['2026-02-29', '2026-02-30', '2026-2-3', '12/12/2026', '1999-12-31', '2101-01-01', 20260101]
        .map((dueDate): [Record<string, unknown>, string] => [{ dueDate }, DUE_BAD]),
      ...[1.5, '5', outsider].map((assigneeId): [Record<string, unknown>, string] => [{ assigneeId }, ASSIGNEE_BAD]),
    ];
    for (const [input, error] of rows) {
      await expectError(s.owner, 'POST', '/api/tasks', { title: 'Việc', ...input }, 400, error, s.ws);
      await expectError(s.owner, 'PATCH', `/api/tasks/${task.id}`, input, 400, error, s.ws);
    }
    await expectError(s.owner, 'POST', '/api/tasks', {}, 400, TITLE_EMPTY, s.ws);
    for (const statusId of ['open', 0, null]) await expectError(s.owner, 'PATCH', `/api/tasks/${task.id}`, { statusId }, 400, STATUS_BAD, s.ws);
    await expectError(s.owner, 'PATCH', `/api/tasks/${task.id}`, {}, 400, UPDATE_EMPTY, s.ws);
    await expectNotAnObjectRefused(s.owner, 'POST', '/api/tasks', s.ws);
    await expectNotAnObjectRefused(s.owner, 'PATCH', `/api/tasks/${task.id}`, s.ws);
    const after = await sendJson(s.owner, 'GET', `/api/tasks/${task.id}`, undefined, s.ws);
    expect(after.body).toMatchObject({ title: 'Gốc', description: '', taskStatus: { name: 'Chưa bắt đầu' }, dueDate: null });
    expect((await sendJson(s.owner, 'GET', '/api/tasks', undefined, s.ws)).body.total).toBe(1);
  });
});

describe('subtasks', () => {
  it('create with [] or 50 entries; 51, a wrong shape or a wrong title is refused', async () => {
    const s = await makeScenario();
    expect((await sendJson(s.owner, 'POST', '/api/tasks', { title: 'Rỗng', subtasks: [] }, s.ws)).body.subtasks).toEqual([]);
    const fifty = await sendJson(s.owner, 'POST', '/api/tasks', { title: 'Đủ', subtasks: [...subtaskItems(49), { title: ' A ', done: true }] }, s.ws);
    expect(fifty.body.subtaskCount).toEqual({ done: 1, total: 50 });
    expect((fifty.body.subtasks as { title: string }[])[49].title).toBe('A');
    const rows: [unknown, string][] = [
      [subtaskItems(51), TOO_MANY], ['x', INVALID], [null, INVALID], [{ title: 'A' }, INVALID], [[null], INVALID], [['A'], INVALID],
      [[{ title: 'A', done: 'true' }], INVALID], [[{ title: 'A', done: 1 }], INVALID], [[{ title: 'A', done: null }], INVALID],
      [[{ title: ' ' }], SUB_EMPTY], [[{}], SUB_EMPTY], [[{ title: 3 }], SUB_EMPTY], [[{ title: times('🌱', 201) }], SUB_LONG],
    ];
    for (const [subtasks, error] of rows) await expectError(s.owner, 'POST', '/api/tasks', { title: 'Việc', subtasks }, 400, error, s.ws);
    expect((await sendJson(s.owner, 'GET', '/api/tasks', undefined, s.ws)).body.total).toBe(2);
  });

  it('R3 add: trims, 200 emoji, done starts false; wrong titles refused; the 50th is accepted and the 51st refused', async () => {
    const s = await makeScenario();
    const created = await sendJson(s.owner, 'POST', '/api/tasks', { title: 'Có con', subtasks: subtaskItems(47) }, s.ws);
    const path = `/api/tasks/${created.body.id}/subtasks`;
    const added = await sendJson(s.owner, 'POST', path, { title: ' A ' }, s.ws);
    expect(added.status).toBe(201);
    expect(added.body).toMatchObject({ title: 'A', done: false });
    expect((await sendJson(s.owner, 'POST', path, { title: times('🌱', 200) }, s.ws)).body.title).toBe(times('🌱', 200));
    for (const title of [undefined, '', '   ', 3]) await expectError(s.owner, 'POST', path, { title }, 400, SUB_EMPTY, s.ws);
    await expectError(s.owner, 'POST', path, { title: times('🌱', 201) }, 400, SUB_LONG, s.ws);
    await expectNotAnObjectRefused(s.owner, 'POST', path, s.ws);
    expect((await sendJson(s.owner, 'POST', path, { title: 'Thứ 50' }, s.ws)).status).toBe(201);
    await expectError(s.owner, 'POST', path, { title: 'Thứ 51' }, 400, TOO_MANY, s.ws);
  });

  it('edit: one field is enough; {} and wrong done values are refused', async () => {
    const s = await makeScenario();
    const task = await createTask(s, {});
    const sub = await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/subtasks`, { title: 'Con' }, s.ws);
    const path = `/api/subtasks/${sub.body.id}`;
    expect((await sendJson(s.owner, 'PATCH', path, { done: true }, s.ws)).body).toMatchObject({ title: 'Con', done: true });
    expect((await sendJson(s.owner, 'PATCH', path, { done: false }, s.ws)).body.done).toBe(false);
    expect((await sendJson(s.owner, 'PATCH', path, { title: ' Đổi ' }, s.ws)).body.title).toBe('Đổi');
    await expectError(s.owner, 'PATCH', path, {}, 400, UPDATE_EMPTY, s.ws);
    for (const done of ['true', 1, null]) await expectError(s.owner, 'PATCH', path, { done }, 400, INVALID, s.ws);
    for (const title of ['', '   ', 3]) await expectError(s.owner, 'PATCH', path, { title }, 400, SUB_EMPTY, s.ws);
    await expectError(s.owner, 'PATCH', path, { title: times('🌱', 201) }, 400, SUB_LONG, s.ws);
    await expectNotAnObjectRefused(s.owner, 'PATCH', path, s.ws);
  });
});
