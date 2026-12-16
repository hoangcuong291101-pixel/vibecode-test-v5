// Layer 1: every row of template_dev/features/labels.md "Examples" that a schema decides.
import { describe, expect, it } from 'vitest';
import { createLabelSchema, updateLabelSchema } from '../labels.schema';
import { createTaskSchema, updateTaskSchema } from '../tasks.schema';
import { parseOptionalId } from '../search.schema';
import { COLORS } from '../../../core/pure/utils/colors';
import { firstError, INVALID, times } from '../../../core/tests/support/first-error';

const NAME_EMPTY = 'Tên nhãn không được để trống.';
const NAME_LONG = 'Tên nhãn tối đa 30 ký tự.';
const COLOR_BAD = 'Màu nhãn không hợp lệ.';
const LABEL_BAD = 'Nhãn không hợp lệ.';
const TOO_MANY = 'Mỗi việc gắn tối đa 10 nhãn.';

describe('label name', () => {
  it('trims and accepts 30 code points', () => {
    expect(createLabelSchema.parse({ name: ' A ', color: 'gray' })).toEqual({ name: 'A', color: 'gray' });
    expect(createLabelSchema.parse({ name: times('🌱', 30), color: 'gray' }).name).toBe(times('🌱', 30));
  });
  it.each([
    [undefined, NAME_EMPTY], ['', NAME_EMPTY], ['   ', NAME_EMPTY], [7, NAME_EMPTY],
    [times('🌱', 31), NAME_LONG], [times('x', 31), NAME_LONG],
  ])('create %j → %s', (name, message) => {
    expect(firstError(createLabelSchema, { name, color: 'gray' })).toBe(message);
  });
  it.each([['', NAME_EMPTY], ['   ', NAME_EMPTY], [7, NAME_EMPTY], [times('🌱', 31), NAME_LONG]])('edit %j → %s', (name, message) => {
    expect(firstError(updateLabelSchema, { name })).toBe(message);
  });
});

describe('label color', () => {
  it.each([...COLORS])('%s is accepted', (color) => {
    expect(firstError(createLabelSchema, { name: 'A', color })).toBeNull();
  });
  it('may be omitted on edit', () => {
    expect(updateLabelSchema.parse({ name: 'A' })).toEqual({ name: 'A' });
  });
  it.each([undefined, 'pink', '', null])('create %j → Màu nhãn không hợp lệ.', (color) => {
    expect(firstError(createLabelSchema, { name: 'A', color })).toBe(COLOR_BAD);
  });
  it.each(['pink', '', null])('edit %j → Màu nhãn không hợp lệ.', (color) => {
    expect(firstError(updateLabelSchema, { color })).toBe(COLOR_BAD);
  });
});

describe('labelIds on a task', () => {
  const ten = Array.from({ length: 10 }, (_, index) => index + 1);
  it('accepts [], ten distinct ids, and omission on edit', () => {
    expect(createTaskSchema.parse({ title: 'A', labelIds: [] }).labelIds).toEqual([]);
    expect(createTaskSchema.parse({ title: 'A', labelIds: ten }).labelIds).toEqual(ten);
    expect(updateTaskSchema.parse({ labelIds: [] })).toEqual({ labelIds: [] });
    expect(updateTaskSchema.parse({ title: 'A' })).not.toHaveProperty('labelIds');
  });
  it('eleven distinct ids → Mỗi việc gắn tối đa 10 nhãn.', () => {
    expect(firstError(createTaskSchema, { title: 'A', labelIds: [...ten, 11] })).toBe(TOO_MANY);
    expect(firstError(updateTaskSchema, { labelIds: [...ten, 11] })).toBe(TOO_MANY);
  });
  it.each([['"1"', '1'], ['[1.5]', [1.5]], ['[null]', [null]], ['[1,1]', [1, 1]], ['["1"]', ['1']], ['null', null]])('%s → Nhãn không hợp lệ.', (_, labelIds) => {
    expect(firstError(createTaskSchema, { title: 'A', labelIds })).toBe(LABEL_BAD);
    expect(firstError(updateTaskSchema, { labelIds })).toBe(LABEL_BAD);
  });
});

describe('label query filter', () => {
  it('a positive id filters; malformed or empty values leave the filter unset', () => {
    expect(parseOptionalId('4')).toBe(4);
    expect(parseOptionalId('99999')).toBe(99999);
    for (const raw of [undefined, null, '', '0', '-1', 'abc', '1.5', '01', ' 1', '9007199254740992', '9999999999999999']) expect(parseOptionalId(raw)).toBeUndefined();
  });
});

describe('body shape', () => {
  it.each([[], 'text', null])('%j → invalid data', (body) => {
    expect(firstError(createLabelSchema, body)).toBe(INVALID);
    expect(firstError(updateLabelSchema, body)).toBe(INVALID);
  });
});
