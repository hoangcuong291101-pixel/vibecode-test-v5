// Notification API behavior.
import { describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { makeScenario, send, sendJson, userId } from '../../../core/tests/support/team-helpers';
import { INVALID, expectError, expectRawError, insertMany } from '../../../core/tests/support/example-helpers';

const NOT_FOUND = 'Không tìm thấy thông báo này.';

describe('page query', () => {
  it('R1 odd values fall back to page 1; real pages are kept, past the end with empty items and the real totals', async () => {
    const s = await makeScenario();
    const member = await userId(s.member);
    const owner = await userId(s.owner);
    const now = new Date().toISOString();
    await insertMany('INSERT INTO notifications (recipient_id, actor_id, type, workspace_id, created_at) VALUES (?, ?, ?, ?, ?)',
      Array.from({ length: 24 }, () => [member, owner, 'assigned', s.ws, now]));
    const page = async (query: string) => (await sendJson(s.member, 'GET', `/api/notifications${query}`)).body;
    const first = await page('');
    expect(first.page).toBe(1);
    const total = first.total;
    expect(total).toBeGreaterThan(20);
    for (const raw of ['0', '-1', '1.5', '01', 'abc', '%201%20', '12345678901']) {
      const body = await page(`?page=${raw}`);
      expect([body.page, body.items.length], raw).toEqual([1, 20]);
    }
    expect((await page('?page=1')).page).toBe(1);
    const second = await page('?page=2');
    expect([second.page, second.items.length, second.total]).toEqual([2, total - 20, total]);
    const far = await page('?page=9999999999');
    expect([far.page, far.items, far.total, far.unread]).toEqual([9_999_999_999, [], total, first.unread]);
  });
});

describe('mark one as read', () => {
  it('the first call sets the read time; later calls keep it', async () => {
    const s = await makeScenario();
    await insertMany('INSERT INTO notifications (recipient_id, actor_id, type, workspace_id, created_at) VALUES (?, ?, ?, ?, ?)',
      [[await userId(s.member), await userId(s.owner), 'invited', s.ws, new Date().toISOString()]]);
    const item = (await sendJson(s.member, 'GET', '/api/notifications')).body.items[0];
    const first = await sendJson(s.member, 'PATCH', `/api/notifications/${item.id}`, { read: true });
    expect(first.status).toBe(200);
    expect(first.body.readAt).not.toBeNull();
    const again = await sendJson(s.member, 'PATCH', `/api/notifications/${item.id}`, { read: true });
    expect(again.body.readAt).toBe(first.body.readAt);
  });

  it('every other body is invalid for a valid path id', async () => {
    const s = await makeScenario();
    await insertMany('INSERT INTO notifications (recipient_id, actor_id, type, workspace_id, created_at) VALUES (?, ?, ?, ?, ?)',
      [[await userId(s.member), await userId(s.owner), 'invited', s.ws, new Date().toISOString()]]);
    const item = (await sendJson(s.member, 'GET', '/api/notifications')).body.items[0];
    const path = `/api/notifications/${item.id}`;
    for (const body of [{ read: false }, { read: 'true' }, { read: null }, {}]) await expectError(s.member, 'PATCH', path, body, 400, INVALID);
    for (const raw of ['[]', '"read"', '{broken', '']) await expectRawError(s.member, 'PATCH', path, raw, 400, INVALID);
    expect((await sendJson(s.member, 'GET', path.replace(/\/\d+$/, ''))).body.items[0].readAt).toBeNull();
  });

  it('path 0, abc, 17 digits, a missing row or another user\'s notification is 404', async () => {
    const s = await makeScenario();
    await insertMany('INSERT INTO notifications (recipient_id, actor_id, type, workspace_id, created_at) VALUES (?, ?, ?, ?, ?)',
      [[await userId(s.member), await userId(s.owner), 'invited', s.ws, new Date().toISOString()]]);
    const theirs = (await sendJson(s.member, 'GET', '/api/notifications')).body.items[0];
    for (const id of ['0', 'abc', '12345678901234567', '999999', String(theirs.id)]) {
      await expectError(s.manager, 'PATCH', `/api/notifications/${id}`, { read: true }, 404, NOT_FOUND);
    }
  });
});

describe('mark all as read', () => {
  it('R2 without a body only the caller\'s unread rows become read, across pages', async () => {
    const s = await makeScenario();
    const member = await userId(s.member);
    const manager = await userId(s.manager);
    const owner = await userId(s.owner);
    const now = new Date().toISOString();
    await insertMany('INSERT INTO notifications (recipient_id, actor_id, type, workspace_id, created_at) VALUES (?, ?, ?, ?, ?)',
      [...Array.from({ length: 25 }, () => [member, owner, 'assigned', s.ws, now]), [manager, owner, 'assigned', s.ws, now]]);
    const managerBefore = (await sendJson(s.manager, 'GET', '/api/notifications/unread-count')).body.unread;
    const response = await send(s.member, 'POST', '/api/notifications/read-all');
    expect(response.status).toBe(200);
    expect((await sendJson(s.member, 'GET', '/api/notifications/unread-count')).body.unread).toBe(0);
    const unreadRows = await env.DB.prepare('SELECT COUNT(*) AS n FROM notifications WHERE recipient_id = ? AND read_at IS NULL').bind(member).first<{ n: number }>();
    expect(unreadRows?.n).toBe(0);
    expect((await sendJson(s.manager, 'GET', '/api/notifications/unread-count')).body.unread).toBe(managerBefore);
  });
});
