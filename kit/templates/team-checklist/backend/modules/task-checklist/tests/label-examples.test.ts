// Layer 2: every row of template_dev/features/labels.md "Examples" through /api/labels and the task body.
import { describe, expect, it } from 'vitest';
import { createTask, makeScenario, sendJson } from '../../../core/tests/support/team-helpers';
import type { Scenario } from '../../../core/tests/support/team-helpers';
import { expectError, expectNotAnObjectRefused, insertMany, times } from '../../../core/tests/support/example-helpers';

const NAME_EMPTY = 'Tên nhãn không được để trống.';
const NAME_LONG = 'Tên nhãn tối đa 30 ký tự.';
const COLOR_BAD = 'Màu nhãn không hợp lệ.';
const LABEL_BAD = 'Nhãn không hợp lệ.';

async function makeLabels(s: Scenario, count: number, prefix = 'Nhãn'): Promise<number[]> {
  const ids: number[] = [];
  for (let index = 0; index < count; index += 1) {
    ids.push((await sendJson(s.owner, 'POST', '/api/labels', { name: `${prefix} ${index}`, color: 'gray' }, s.ws)).body.id);
  }
  return ids;
}

describe('label name and color', () => {
  it('create: trims, 30 emoji, every palette key; wrong values have their sentence', async () => {
    const s = await makeScenario();
    const trimmed = await sendJson(s.owner, 'POST', '/api/labels', { name: ' A ', color: 'gray' }, s.ws);
    expect(trimmed.status).toBe(201);
    expect(trimmed.body).toMatchObject({ name: 'A', color: 'gray' });
    expect((await sendJson(s.owner, 'POST', '/api/labels', { name: times('🌱', 30), color: 'purple' }, s.ws)).body.name).toBe(times('🌱', 30));
    expect((await sendJson(s.owner, 'POST', '/api/labels', { name: '<b>qa</b>', color: 'red' }, s.ws)).body.name).toBe('<b>qa</b>');
    for (const name of [undefined, '', '   ', 7]) await expectError(s.owner, 'POST', '/api/labels', { name, color: 'gray' }, 400, NAME_EMPTY, s.ws);
    await expectError(s.owner, 'POST', '/api/labels', { name: times('🌱', 31), color: 'gray' }, 400, NAME_LONG, s.ws);
    for (const color of [undefined, 'pink', '', null]) await expectError(s.owner, 'POST', '/api/labels', { name: 'B', color }, 400, COLOR_BAD, s.ws);
    await expectNotAnObjectRefused(s.owner, 'POST', '/api/labels', s.ws);
  });

  it('a name equal to another label without accents or case is refused, on create and edit', async () => {
    const s = await makeScenario();
    const gap = await sendJson(s.owner, 'POST', '/api/labels', { name: 'gap', color: 'red' }, s.ws);
    await expectError(s.owner, 'POST', '/api/labels', { name: ' GẤP ', color: 'blue' }, 400, 'Đã có nhãn tên này.', s.ws);
    const other = await sendJson(s.owner, 'POST', '/api/labels', { name: 'Khác', color: 'blue' }, s.ws);
    await expectError(s.owner, 'PATCH', `/api/labels/${other.body.id}`, { name: ' GẤP ' }, 400, 'Đã có nhãn tên này.', s.ws);
    // Renaming a label to its own name in another case is fine.
    expect((await sendJson(s.owner, 'PATCH', `/api/labels/${gap.body.id}`, { name: 'Gấp' }, s.ws)).body.name).toBe('Gấp');
  });

  it('edit: omitted color keeps the colour; wrong values have their sentence', async () => {
    const s = await makeScenario();
    const label = await sendJson(s.owner, 'POST', '/api/labels', { name: 'Gốc', color: 'green' }, s.ws);
    const path = `/api/labels/${label.body.id}`;
    expect((await sendJson(s.owner, 'PATCH', path, { name: ' Mới ' }, s.ws)).body).toMatchObject({ name: 'Mới', color: 'green' });
    for (const name of ['', '   ', 7]) await expectError(s.owner, 'PATCH', path, { name }, 400, NAME_EMPTY, s.ws);
    await expectError(s.owner, 'PATCH', path, { name: times('🌱', 31) }, 400, NAME_LONG, s.ws);
    for (const color of ['pink', '', null]) await expectError(s.owner, 'PATCH', path, { color }, 400, COLOR_BAD, s.ws);
    await expectNotAnObjectRefused(s.owner, 'PATCH', path, s.ws);
  });
});

describe('workspace capacity', () => {
  it('the 50th label is saved, the 51st refused', async () => {
    const s = await makeScenario();
    const now = new Date().toISOString();
    const rows = Array.from({ length: 49 }, (_, index) => [s.ws, `Sẵn ${index}`, `san ${index}`, 'gray', now, now]);
    await insertMany('INSERT INTO labels (workspace_id, name, name_key, color, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', rows);
    expect((await sendJson(s.owner, 'POST', '/api/labels', { name: 'Thứ 50', color: 'gray' }, s.ws)).status).toBe(201);
    await expectError(s.owner, 'POST', '/api/labels', { name: 'Thứ 51', color: 'gray' }, 400, 'Nhóm đã có tối đa 50 nhãn.', s.ws);
  });
});

describe('labelIds on a task', () => {
  it('ten distinct ids apply all ten; [] removes every label; omitted on edit keeps them', async () => {
    const s = await makeScenario();
    const ids = await makeLabels(s, 10);
    const task = await createTask(s, { labelIds: ids });
    expect((task.labels as unknown[]).length).toBe(10);
    const kept = await sendJson(s.owner, 'PATCH', `/api/tasks/${task.id}`, { title: 'Đổi tên' }, s.ws);
    expect((kept.body.labels as unknown[]).length).toBe(10);
    const cleared = await sendJson(s.owner, 'PATCH', `/api/tasks/${task.id}`, { labelIds: [] }, s.ws);
    expect(cleared.body.labels).toEqual([]);
  });

  it('eleven ids, malformed values, duplicates and foreign or missing ids are refused', async () => {
    const s = await makeScenario();
    const ids = await makeLabels(s, 11);
    const other = await makeScenario();
    const foreign = (await sendJson(other.owner, 'POST', '/api/labels', { name: 'Ngoài', color: 'red' }, other.ws)).body.id;
    const task = await createTask(s, {});
    const bodies: [unknown, string][] = [
      [ids, 'Mỗi việc gắn tối đa 10 nhãn.'],
      ['1', LABEL_BAD], [[1.5], LABEL_BAD], [[null], LABEL_BAD], [[ids[0], ids[0]], LABEL_BAD], [[foreign], LABEL_BAD], [[999999], LABEL_BAD],
    ];
    for (const [labelIds, error] of bodies) {
      await expectError(s.owner, 'POST', '/api/tasks', { title: 'Việc', labelIds }, 400, error, s.ws);
      await expectError(s.owner, 'PATCH', `/api/tasks/${task.id}`, { labelIds }, 400, error, s.ws);
    }
  });
});

describe('label query filter', () => {
  it('a known id filters, an unknown id gives an empty list, malformed or empty values mean all', async () => {
    const s = await makeScenario();
    const [label] = await makeLabels(s, 1);
    await createTask(s, { title: 'Có nhãn', labelIds: [label] });
    await createTask(s, { title: 'Không nhãn' });
    const total = async (query: string) => (await sendJson(s.owner, 'GET', `/api/tasks${query}`, undefined, s.ws)).body.total;
    expect(await total(`?label=${label}`)).toBe(1);
    expect(await total('?label=999999')).toBe(0);
    for (const query of ['', '?label=', '?label=abc', '?label=-1', '?label=1.5', '?label=0']) expect(await total(query), query).toBe(2);
    const mine = async (query: string) => (await sendJson(s.owner, 'GET', `/api/my-tasks${query}`)).body.total;
    expect(await mine('?label=999999')).toBe(0);
    expect(await mine('?label=abc')).toBe(await mine(''));
  });
});
