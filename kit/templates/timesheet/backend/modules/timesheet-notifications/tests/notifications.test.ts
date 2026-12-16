import { beforeEach, describe, expect, it } from 'vitest';
import { sendJson, resetDb } from "../../../core/tests/support/timesheet-helpers";

type Notice = { id: number; kind: string; message: string; link: string; createdAt: string; read: boolean };
type List = { items: Notice[]; unread: number };
beforeEach(resetDb);

describe('notifications (O7)', () => {
  it('R1 lists the admin inbox newest first with the unread count', async () => {
    const { status, body } = await sendJson<List>('demo', 'GET', '/notifications');
    expect(status).toBe(200);
    expect(body.unread).toBe(3);
    expect(body.items.map(item => item.id)).toEqual([1, 3, 2, 4, 5, 6]);
    expect(body.items[0]).toEqual({ id: 1, kind: 'late', message: 'Phạm Thu Hà vào ca muộn 12 phút.', link: '#/', createdAt: '2026-12-09T08:12', read: false });
  });
  it('shows an employee only their own rows', async () => {
    const lan = await sendJson<List>('lan', 'GET', '/notifications');
    expect(lan.body.items.map(item => item.id)).toEqual([8, 7]);
    expect(lan.body.unread).toBe(1);
    expect((await sendJson<List>('minh', 'GET', '/notifications')).body).toEqual({ items: [], unread: 0 });
  });
  it('marks one row read once and keeps it read', async () => {
    expect((await sendJson<Notice>('demo', 'PATCH', '/notifications/1', { read: true })).body.read).toBe(true);
    expect((await sendJson<Notice>('demo', 'PATCH', '/notifications/1', { read: true })).status).toBe(200);
    expect((await sendJson<List>('demo', 'GET', '/notifications')).body.unread).toBe(2);
  });
  it.each([[{ read: false }], [{ read: 'true' }], [{ read: null }], [{}], [[true]], ['x']])('refuses body %j', async body => {
    expect(await sendJson('demo', 'PATCH', '/notifications/1', body)).toEqual({ status: 400, body: { error: 'Dữ liệu gửi lên không hợp lệ.' } });
  });
  it.each(['0', 'abc', '12345678901234567', '999', '7'])('answers 404 for id %s (missing or not yours)', async id => {
    expect(await sendJson('demo', 'PATCH', '/notifications/' + id, { read: true })).toEqual({ status: 404, body: { error: 'Không tìm thấy thông báo này.' } });
  });
  it('marks all of the caller and nobody else', async () => {
    expect((await sendJson('demo', 'POST', '/notifications/read-all')).body).toEqual({ ok: true });
    expect((await sendJson<List>('demo', 'GET', '/notifications')).body.unread).toBe(0);
    expect((await sendJson<List>('lan', 'GET', '/notifications')).body.unread).toBe(1);
  });
  it('needs a session', async () => {
    expect((await sendJson(null, 'GET', '/notifications')).status).toBe(401);
  });
});
