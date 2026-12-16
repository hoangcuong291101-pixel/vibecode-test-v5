import { env } from 'cloudflare:workers';
import { beforeEach, expect, it } from 'vitest';
import { jsonBody, request, resetDb } from "../../../core/tests/support/timesheet-helpers";

const login = (username = 'demo', password = 'demo123', cookie?: string) =>
  request('/api/auth/sign-in', jsonBody('POST', { username, password }), cookie);
const cookieOf = (r: Response) => r.headers.get('set-cookie')!.split(';')[0];
const me = (cookie: string) => request('/api/auth/me', {}, cookie);
beforeEach(async () => {
  await resetDb();
  await env.DB.exec('UPDATE users SET failed_attempts = 0, locked_until = NULL');
});
it('R2 rotates a private session cookie, returns public fields and revokes it on sign-out', async () => {
  const response = await login(' DEMO ');
  expect(response.status).toBe(200);
  expect(response.headers.get('set-cookie')).toMatch(/HttpOnly/i);
  const first = cookieOf(response);
  const next = await login('lan', 'demo123', first);
  const second = cookieOf(next);
  expect(second).not.toBe(first);
  expect((await me(first)).status).toBe(401);
  expect(await (await me(second)).json()).toEqual({ now: '2026-12-09T08:15', user: { id: expect.any(Number), role: 'employee', employeeId: 3, username: 'lan', displayName: 'Nguyễn Thị Lan', scheduleType: 'shift', scheduleEnabled: true } });
  expect((await request('/api/auth/sign-out', { method: 'POST' }, second)).status).toBe(200);
  expect((await me(second)).status).toBe(401);
});
it('requires admin for live badge counts and has no registration route', async () => {
  expect((await request('/api/admin/badges')).status).toBe(401);
  expect((await request('/api/admin/badges', {}, cookieOf(await login('lan')))).status).toBe(403);
  const admin = cookieOf(await login());
  expect(await (await request('/api/admin/badges', {}, admin)).json()).toEqual({ leave: 2, advances: 1, records: 1 });
  expect((await request('/api/auth/sign-up', jsonBody('POST', {}), admin)).status).toBe(404);
});
it('locks on the fifth failure and allows a valid password after expiry', async () => {
  for (let i = 0; i < 5; i++) expect((await login('huy', 'wrong')).status).toBe(401);
  expect((await login('huy')).status).toBe(401);
  await env.DB.prepare("UPDATE users SET locked_until = '2000-01-01' WHERE username = 'huy'").run();
  expect((await login('huy')).status).toBe(200);
});
it('invalidates prior sessions on password change and employee deactivation', async () => {
  const first = cookieOf(await login('lan'));
  await env.DB.batch([env.DB.prepare("UPDATE users SET password_hash = 'changed' WHERE username = 'lan'"),
    env.DB.prepare("DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = 'lan')")]);
  expect((await me(first)).status).toBe(401);
  const other = cookieOf(await login('minh'));
  await env.DB.exec('UPDATE employees SET active = 0 WHERE id = 2');
  expect((await me(other)).status).toBe(401);
  expect((await login('minh')).status).toBe(401);
});
it('R2 a stopped employee cannot sign in, an active one can again', async () => {
  await env.DB.exec('UPDATE employees SET active = 0 WHERE id = 2');
  const blocked = await login('minh');
  expect(blocked.status).toBe(401);
  expect(await blocked.json()).toEqual({ error: 'Tài khoản đã bị khoá. Hãy liên hệ người quản lý.' });
  await env.DB.exec('UPDATE employees SET active = 1 WHERE id = 2');
  expect((await login('minh')).status).toBe(200);
});
it('R3 gives no session to a user without a staff role', async () => {
  await env.DB.exec('DELETE FROM staff_roles WHERE user_id = (SELECT id FROM users WHERE username = \'huy\')');
  expect((await login('huy')).status).toBe(401);
  const row = await env.DB.prepare("SELECT count(*) AS n FROM sessions WHERE user_id = (SELECT id FROM users WHERE username = 'huy')").first<{ n: number }>();
  expect(row!.n).toBe(0);
});
it.each([
  ['', 'x', 400, 'Vui lòng nhập tên đăng nhập.'], ['lan', '', 400, 'Vui lòng nhập mật khẩu.'],
  ['unknown', 'wrong', 401, 'Tên đăng nhập hoặc mật khẩu không đúng'],
  ['lan', 'a'.repeat(129), 401, 'Tên đăng nhập hoặc mật khẩu không đúng'],
])('validates credentials for %s', async (name, password, status, message) => {
  const response = await login(name as string, password as string);
  expect(response.status).toBe(status);
  expect(await response.json()).toEqual({ error: message });
});

it('returns 400 on malformed JSON, allows unauthenticated sign-out, and rejects expired sessions', async () => {
  const badJson = await request('/api/auth/sign-in', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{bad',
  });
  expect(badJson.status).toBe(400);
  expect(await badJson.json()).toEqual({ error: 'Dữ liệu gửi lên không hợp lệ.' });

  const anonSignOut = await request('/api/auth/sign-out', { method: 'POST' });
  expect(anonSignOut.status).toBe(200);
  expect(await anonSignOut.json()).toEqual({ ok: true });

  const cookie = cookieOf(await login('lan'));
  await env.DB.prepare("UPDATE sessions SET expires_at = '2026-12-09T08:15'").run();
  expect((await me(cookie)).status).toBe(401);
});
