// Layer 1: every row of template_dev/features/task-assign.md "Examples" that a schema decides.
import { describe, expect, it } from 'vitest';
import { createTaskSchema, updateTaskSchema } from '../tasks.schema';
import { addSubtaskSchema, addSubtaskSchemaForCount, newSubtasksSchema, updateSubtaskSchema } from '../subtasks.schema';
import { firstError, INVALID, times, UPDATE_EMPTY } from '../../../core/tests/support/first-error';

const TITLE_EMPTY = 'Tiêu đề không được để trống.';
const TITLE_LONG = 'Tiêu đề tối đa 200 ký tự.';
const DUE_BAD = 'Hạn chót không hợp lệ.';
const STATUS_BAD = 'Trạng thái không hợp lệ.';
const ASSIGNEE_BAD = 'Người được giao không còn ở trong nhóm.';
const SUB_EMPTY = 'Tên việc con không được để trống.';
const SUB_LONG = 'Tên việc con tối đa 200 ký tự.';
const TOO_MANY_SUBTASKS = 'Mỗi việc có tối đa 50 việc con.';

const create = (fields: Record<string, unknown>) => firstError(createTaskSchema, { title: 'Việc', ...fields });

describe('title', () => {
  it('trims and accepts 200 code points', () => {
    expect(createTaskSchema.parse({ title: ' A ' }).title).toBe('A');
    expect(createTaskSchema.parse({ title: times('🌱', 200) }).title).toBe(times('🌱', 200));
    expect(createTaskSchema.parse({ title: '<b>qa</b>' }).title).toBe('<b>qa</b>');
  });
  it.each([
    [undefined, TITLE_EMPTY], ['', TITLE_EMPTY], ['   ', TITLE_EMPTY], ['\t\n', TITLE_EMPTY], [5, TITLE_EMPTY], [null, TITLE_EMPTY],
    [times('🌱', 201), TITLE_LONG],
  ])('create %j → %s', (title, message) => {
    expect(firstError(createTaskSchema, { title })).toBe(message);
  });
  it.each([['', TITLE_EMPTY], ['   ', TITLE_EMPTY], [5, TITLE_EMPTY], [times('🌱', 201), TITLE_LONG]])('edit %j → %s', (title, message) => {
    expect(firstError(updateTaskSchema, { title })).toBe(message);
  });
});

describe('description', () => {
  it('accepts "", 5000 code points, and trims', () => {
    expect(createTaskSchema.parse({ title: 'A', description: '' }).description).toBe('');
    expect(createTaskSchema.parse({ title: 'A', description: times('🌱', 5000) }).description).toBe(times('🌱', 5000));
    expect(createTaskSchema.parse({ title: 'A', description: '  dòng 1\ndòng 2  ' }).description).toBe('dòng 1\ndòng 2');
  });
  it('5001 code points → Mô tả tối đa 5000 ký tự.', () => {
    expect(create({ description: times('🌱', 5001) })).toBe('Mô tả tối đa 5000 ký tự.');
    expect(firstError(updateTaskSchema, { description: times('x', 5001) })).toBe('Mô tả tối đa 5000 ký tự.');
  });
  it.each([1, null, false, ['a']])('non-string %j → invalid data', (description) => {
    expect(create({ description })).toBe(INVALID);
  });
});

describe('dueDate', () => {
  it.each(['2000-01-01', '2028-02-29', '2100-12-31', null])('%j is accepted', (dueDate) => {
    expect(create({ dueDate })).toBeNull();
    expect(firstError(updateTaskSchema, { dueDate })).toBeNull();
  });
  it.each(['2026-02-29', '2026-02-30', '2026-2-3', '12/12/2026', '1999-12-31', '2101-01-01', '', 20260101, true])('%j → Hạn chót không hợp lệ.', (dueDate) => {
    expect(create({ dueDate })).toBe(DUE_BAD);
    expect(firstError(updateTaskSchema, { dueDate })).toBe(DUE_BAD);
  });
});

describe('retired priority', () => {
  it('ignores the old field on create', () => {
    expect(createTaskSchema.parse({ title: 'A', priority: 'high' })).not.toHaveProperty('priority');
  });
});

describe('status', () => {
  it.each([1, 2, 300])('edit %s is accepted', (statusId) => {
    expect(updateTaskSchema.parse({ statusId })).toEqual({ statusId });
  });
  it.each(['open', 0, null])('edit %j → Trạng thái không hợp lệ.', (statusId) => {
    expect(firstError(updateTaskSchema, { statusId })).toBe(STATUS_BAD);
  });
  it('create ignores the key, even when the value is wrong', () => {
    expect(createTaskSchema.parse({ title: 'A', status: 'done' })).not.toHaveProperty('status');
    expect(create({ status: 'open' })).toBeNull();
  });
});

describe('assigneeId', () => {
  it.each([5, null])('%j is accepted (membership is checked by the service)', (assigneeId) => {
    expect(create({ assigneeId })).toBeNull();
  });
  it.each([1.5, '5', true])('%j → Người được giao không còn ở trong nhóm.', (assigneeId) => {
    expect(create({ assigneeId })).toBe(ASSIGNEE_BAD);
    expect(firstError(updateTaskSchema, { assigneeId })).toBe(ASSIGNEE_BAD);
  });
});

describe('subtask title and done', () => {
  it('trims and accepts 200 code points; done defaults to false', () => {
    expect(addSubtaskSchema.parse({ title: ' A ' })).toEqual({ title: 'A' });
    expect(newSubtasksSchema.parse([{ title: times('🌱', 200) }])).toEqual([{ title: times('🌱', 200), done: false }]);
    expect(newSubtasksSchema.parse([{ title: 'A', done: true }])).toEqual([{ title: 'A', done: true }]);
  });
  it.each([[undefined, SUB_EMPTY], ['', SUB_EMPTY], ['   ', SUB_EMPTY], [3, SUB_EMPTY], [times('🌱', 201), SUB_LONG]])('%j → %s', (title, message) => {
    expect(firstError(addSubtaskSchema, { title })).toBe(message);
    expect(firstError(newSubtasksSchema, [{ title }])).toBe(message);
    if (title !== undefined) expect(firstError(updateSubtaskSchema, { title })).toBe(message);
  });
  it.each([true, false])('done %j is accepted on edit', (done) => {
    expect(updateSubtaskSchema.parse({ done })).toEqual({ done });
  });
  it.each(['true', 1, null])('done %j → invalid data', (done) => {
    expect(firstError(updateSubtaskSchema, { done })).toBe(INVALID);
    expect(firstError(newSubtasksSchema, [{ title: 'A', done }])).toBe(INVALID);
  });
});

describe('subtasks on create', () => {
  const items = (count: number) => Array.from({ length: count }, (_, index) => ({ title: `Việc con ${index}` }));
  it('accepts [] and 50 entries', () => {
    expect(create({ subtasks: [] })).toBeNull();
    expect(create({ subtasks: items(50) })).toBeNull();
  });
  it('51 entries → Mỗi việc có tối đa 50 việc con.', () => {
    expect(create({ subtasks: items(51) })).toBe(TOO_MANY_SUBTASKS);
  });
  it.each([['non-array', 'x'], ['null', null], ['object', { title: 'A' }], ['null item', [null]], ['string item', ['A']]])('%s → invalid data', (_, subtasks) => {
    expect(create({ subtasks })).toBe(INVALID);
  });
  it('an invalid title gives the subtask title error', () => {
    expect(create({ subtasks: [{ title: ' ' }] })).toBe(SUB_EMPTY);
    expect(create({ subtasks: [{ title: times('x', 201) }] })).toBe(SUB_LONG);
  });
});

describe('adding to an existing task', () => {
  it('the 50th subtask is accepted, the 51st refused', () => {
    expect(firstError(addSubtaskSchemaForCount(49), { title: 'A' })).toBeNull();
    expect(firstError(addSubtaskSchemaForCount(50), { title: 'A' })).toBe(TOO_MANY_SUBTASKS);
  });
});

describe('edit body', () => {
  it('one writable field is enough', () => {
    expect(updateTaskSchema.parse({ statusId: 1 })).toEqual({ statusId: 1 });
    expect(updateSubtaskSchema.parse({ done: false })).toEqual({ done: false });
  });
  it('{} → Không có thông tin nào để cập nhật.', () => {
    expect(firstError(updateTaskSchema, {})).toBe(UPDATE_EMPTY);
    expect(firstError(updateSubtaskSchema, {})).toBe(UPDATE_EMPTY);
  });
  it.each([[], 'text', null])('%j → invalid data', (body) => {
    for (const schema of [createTaskSchema, updateTaskSchema, addSubtaskSchema, updateSubtaskSchema]) expect(firstError(schema, body)).toBe(INVALID);
  });
});
