// Notification payload schemas and query parsing.
import { describe, expect, it } from 'vitest';
import { markNotificationReadSchema } from '../notifications.schema';
import { parsePage } from '../../../core/pure/common';
import { firstError, INVALID } from '../../../core/tests/support/first-error';

describe('page query', () => {
  it.each([undefined, null, '', '0', '-1', '1.5', '01', 'abc', ' 1 ', '12345678901'])('%j falls back to page 1', (raw) => {
    expect(parsePage(raw)).toBe(1);
  });
  it.each([['1', 1], ['2', 2], ['9999999999', 9_999_999_999]])('%s is kept', (raw, page) => {
    expect(parsePage(raw)).toBe(page);
  });
});

describe('mark one as read', () => {
  it('{"read":true} is accepted', () => {
    expect(markNotificationReadSchema.parse({ read: true })).toEqual({ read: true });
  });
  it.each([{ read: false }, { read: 'true' }, { read: null }, {}, [], 'read', null])('%j → invalid data', (body) => {
    expect(firstError(markNotificationReadSchema, body)).toBe(INVALID);
  });
});
