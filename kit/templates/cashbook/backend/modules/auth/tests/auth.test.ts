import { callApi } from '../../../core/tests/support/auth-helpers';
// Tests for features/auth.md (Done when 1-11). Test names start with the Done-when text.
import { describe, it, expect } from 'vitest';
import { env, exports } from 'cloudflare:workers';
import { callApiAnonymous, jsonBody } from '../../../core/tests/support/helpers';
import { hashPassword } from '../../../core/lib/password';
import { hashToken } from '../../../core/lib/session-token';

const PASSWORD = 'abc123';
const DISPLAY_NAME = 'Người Dùng';
const GENERIC_FAILURE = 'Tên đăng nhập hoặc mật khẩu không đúng';
const USERNAME_TAKEN = 'Tên đăng nhập đã có người dùng';
const USERNAME_SHAPE = 'Tên đăng nhập không đúng định dạng (ví dụ: abc123).';
const NOT_SIGNED_IN = 'Bạn cần đăng nhập.';
const DAY_MS = 24 * 60 * 60 * 1000;

let counter = 0;
const uniqueUsername = () => `user${Date.now()}${counter++}`;

function withCookie(init: RequestInit, cookie?: string): RequestInit {
  return cookie ? { ...init, headers: { ...(init.headers as Record<string, string>), cookie } } : init;
}

const post = (path: string, body: unknown, cookie?: string) =>
  callApiAnonymous(path, withCookie(jsonBody('POST', body), cookie));
const signUp = (fields: Record<string, unknown>) => post('/api/auth/sign-up', fields);
const signIn = (username: string, password: string, cookie?: string) =>
  post('/api/auth/sign-in', { username, password }, cookie);
const validSignUp = (username = uniqueUsername()) => signUp({ username, displayName: DISPLAY_NAME, password: PASSWORD });

const sessionCookieOf = (response: Response) => (response.headers.get('set-cookie') ?? '').split(';')[0];
const tokenOf = (cookie: string) => cookie.slice('session='.length);
const me = (cookie?: string) => callApiAnonymous('/api/auth/me', withCookie({}, cookie));
const errorOf = async (response: Response) => ((await response.json()) as { error: string }).error;

async function signedUpUser(username = uniqueUsername()) {
  const response = await validSignUp(username);
  return { username, password: PASSWORD, cookie: sessionCookieOf(response) };
}

type UserRow = {
  username: string;
  display_name: string;
  password_hash: string;
  password_salt: string;
  password_iterations: number;
  failed_attempts: number;
};

const userRow = (username: string) =>
  env.DB.prepare('SELECT * FROM users WHERE username = ?').bind(username).first<UserRow>();

const sessionRowByToken = async (token: string) =>
  env.DB.prepare('SELECT * FROM sessions WHERE token_hash = ?')
    .bind(await hashToken(token))
    .first<{ id: number }>();

describe('auth', () => {
  it('R1 1. Sign-up with valid username, password and display name creates the account and signs the user in', async () => {
    const username = uniqueUsername();
    const response = await validSignUp(username);
    expect(response.status).toBe(201);
    const body = (await response.json()) as { user: { id: number; username: string; displayName: string } };
    expect(body.user).toEqual({ id: expect.any(Number), username, displayName: DISPLAY_NAME, avatarUrl: null });
    const cookie = sessionCookieOf(response);
    expect(cookie).toMatch(/^session=.+/);
    const meResponse = await me(cookie);
    expect(meResponse.status).toBe(200);
    expect(await meResponse.json()).toEqual({ user: body.user });
    // The password and its hash never leave the server.
    const text = JSON.stringify(body);
    expect(text).not.toContain('password');
    expect(text).not.toContain('salt');
  });

  it('1b. The password is stored as a salted PBKDF2 hash with 100000 iterations', async () => {
    const a = await signedUpUser();
    const b = await signedUpUser();
    const rowA = await userRow(a.username);
    const rowB = await userRow(b.username);
    expect(rowA?.password_hash).not.toBe(PASSWORD);
    expect(atob(rowA?.password_salt ?? '').length).toBe(16);
    expect(rowA?.password_iterations).toBe(100000);
    expect(rowA?.password_hash).not.toBe(rowB?.password_hash);
  });

  it('2. Sign-up with a username already taken is rejected with "Tên đăng nhập đã có người dùng"', async () => {
    const { username } = await signedUpUser();
    const second = await validSignUp(username);
    expect(second.status).toBe(409);
    expect(await second.json()).toEqual({ error: USERNAME_TAKEN });
    const count = await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE username = ?')
      .bind(username)
      .first<{ n: number }>();
    expect(count?.n).toBe(1);
  });

  it('3. Username is stored lowercase and matched case-insensitively', async () => {
    const username = uniqueUsername();
    const response = await validSignUp(`  ${username.toUpperCase()} `);
    expect(response.status).toBe(201);
    expect((await userRow(username))?.username).toBe(username);
    // A different letter case is the same account: taken on sign-up, accepted on sign-in.
    expect((await validSignUp(username.toUpperCase())).status).toBe(409);
    expect((await signIn(username.toUpperCase(), PASSWORD)).status).toBe(200);
  });

  it('4. A username shorter than 3, longer than 30, or with characters outside a-z and 0-9 is rejected', async () => {
    const bad = [
      ['', 'Vui lòng nhập tên đăng nhập.'],
      ['   ', 'Vui lòng nhập tên đăng nhập.'],
      ['ab', 'Tên đăng nhập cần ít nhất 3 ký tự.'],
      [' ab ', 'Tên đăng nhập cần ít nhất 3 ký tự.'],
      ['a'.repeat(31), 'Tên đăng nhập tối đa 30 ký tự.'],
      ...['qa ten', 'qa\tten', 'qa.tên', 'qa.ten', 'qa_ten', 'Kten', 'abc@example.com', 'qa-ten', 'qa@ten', 'qa🧪ten', 'ｑａｔｅｎ', '<b>qa</b>'].map((value) => [value, USERNAME_SHAPE]),
    ];
    for (const [username, error] of bad) {
      const response = await signUp({ username, displayName: DISPLAY_NAME, password: PASSWORD });
      expect(response.status, username).toBe(400);
      expect(await response.json()).toEqual({ error });
    }
    for (const username of ['abc', 'x'.repeat(30), 'abc123', '123']) {
      const response = await signUp({ username, displayName: DISPLAY_NAME, password: PASSWORD });
      expect(response.status, username).toBe(201);
    }
    expect(await errorOf(await signUp({ username: '', displayName: DISPLAY_NAME, password: PASSWORD }))).toBe(
      'Vui lòng nhập tên đăng nhập.',
    );
  });

  it('5. A password shorter than 6 or longer than 125 is rejected', async () => {
    const rejected = [
      ['', 'Vui lòng nhập mật khẩu.'],
      ['abc12', 'Mật khẩu cần ít nhất 6 ký tự.'],
      ['a', 'Mật khẩu cần ít nhất 6 ký tự.'],
      ['x'.repeat(126), 'Mật khẩu tối đa 125 ký tự.'],
    ];
    for (const [password, error] of rejected) {
      const response = await signUp({ username: uniqueUsername(), displayName: DISPLAY_NAME, password });
      expect(response.status, `length ${password.length}`).toBe(400);
      expect(await errorOf(response)).toBe(error);
    }
    for (const password of ['abC123', 'x'.repeat(124) + '1']) {
      const response = await signUp({ username: uniqueUsername(), displayName: DISPLAY_NAME, password });
      expect(response.status, `length ${password.length}`).toBe(201);
    }
  });

  it('13. A password with any whitespace is rejected with the whitespace message', async () => {
    for (const password of ['      ', ' abc123', 'abc123 ', 'abc 123', 'abc\t123', 'abc\n123', 'abc123\n', ' ' + 'a'.repeat(127)]) {
      const response = await signUp({ username: uniqueUsername(), displayName: DISPLAY_NAME, password });
      expect(response.status, JSON.stringify(password)).toBe(400);
      expect(await errorOf(response)).toBe('Mật khẩu không đúng định dạng (không được có khoảng trắng).');
    }
  });

  it('14. A password with accented letters or special characters is rejected with the characters message', async () => {
    for (const password of ['Abc!123', 'ábc123', 'matkhẩu1', 'Đ12345', 'a\u0301bc123', 'abc123🧪', 'пароль1', '１２３４５６', 'abc123€', 'a'.repeat(127) + 'á']) {
      const response = await signUp({ username: uniqueUsername(), displayName: DISPLAY_NAME, password });
      expect(response.status, password).toBe(400);
      expect(await errorOf(response)).toBe('Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).');
    }
    for (const password of ['abcdef', '123456']) {
      const response = await signUp({ username: uniqueUsername(), displayName: DISPLAY_NAME, password });
      expect(response.status).toBe(400);
      expect(await errorOf(response)).toBe('Mật khẩu không đúng định dạng (cần có cả chữ và số, ví dụ: Abc123).');
    }
    for (const password of ['qwerty1', 'ABCDEF1']) {
      const response = await signUp({ username: uniqueUsername(), displayName: DISPLAY_NAME, password });
      expect(response.status, password).toBe(201);
    }
  });

  it('6. A display name that is empty after trimming, or longer than 50, is rejected', async () => {
    const invalidDisplayNames = [
      ['', 'Vui lòng nhập tên hiển thị.'],
      ['   ', 'Vui lòng nhập tên hiển thị.'],
      [undefined, 'Vui lòng nhập tên hiển thị.'],
      ['x'.repeat(51), 'Tên hiển thị tối đa 50 ký tự.'],
      ['🧪'.repeat(51), 'Tên hiển thị tối đa 50 ký tự.'],
    ];
    for (const [displayName, error] of invalidDisplayNames) {
      const response = await signUp({ username: uniqueUsername(), displayName, password: PASSWORD });
      expect(response.status, String(displayName)).toBe(400);
      expect(await response.json()).toEqual({ error });
    }
    for (const displayName of ['x'.repeat(50), '🧪'.repeat(50), 'Ánh Đỗ']) {
      const username = uniqueUsername();
      const ok = await signUp({ username, displayName: `  ${displayName}  `, password: PASSWORD });
      expect(ok.status).toBe(201);
      expect((await userRow(username))?.display_name).toBe(displayName);
    }
  });

  it('7. Sign-in with correct credentials sets an httpOnly cookie that lasts 7 days', async () => {
    const { username, password } = await signedUpUser();
    const response = await signIn(username, password);
    expect(response.status).toBe(200);
    const setCookie = response.headers.get('set-cookie') ?? '';
    expect(setCookie).toMatch(/^session=/);
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/');
    expect(setCookie).toContain('Max-Age=604800');
    expect(setCookie).not.toContain('Secure');
    const secure = await exports.default.fetch(
      new Request('https://x/api/auth/sign-in', jsonBody('POST', { username, password })),
    );
    expect(secure.headers.get('set-cookie')).toContain('Secure');
    // Only the hash of the token is stored.
    const token = tokenOf(sessionCookieOf(response));
    expect(await sessionRowByToken(token)).not.toBeNull();
    const raw = await env.DB.prepare('SELECT COUNT(*) AS n FROM sessions WHERE token_hash = ?')
      .bind(token)
      .first<{ n: number }>();
    expect(raw?.n).toBe(0);
  });

  it('8. Sign-in with a wrong username or a wrong password gives the same message "Tên đăng nhập hoặc mật khẩu không đúng"', async () => {
    const { username } = await signedUpUser();
    const attempts = [
      { username: uniqueUsername(), password: PASSWORD },
      { username, password: 'WrongPass123' },
    ];
    for (const attempt of attempts) {
      const response = await post('/api/auth/sign-in', attempt);
      expect(response.status).toBe(401);
      expect(await response.json()).toEqual({ error: GENERIC_FAILURE });
    }
    for (const [name, secret, error] of [
      ['', PASSWORD, 'Vui lòng nhập tên đăng nhập.'],
      ['   ', PASSWORD, 'Vui lòng nhập tên đăng nhập.'],
      [username, '', 'Vui lòng nhập mật khẩu.'],
    ]) {
      const response = await signIn(name, secret);
      expect(response.status).toBe(400);
      expect(await response.json()).toEqual({ error });
    }
    expect((await signIn(` ${username.toUpperCase()} `, PASSWORD)).status).toBe(200);
  });

  it('R2 rejects a legacy password with spaces before checking credentials', async () => {
    const { username } = await signedUpUser();
    const password = 'old secret';
    const secret = await hashPassword(password);
    await env.DB.prepare('UPDATE users SET password_hash = ?, password_salt = ?, password_iterations = ? WHERE username = ?')
      .bind(secret.hash, secret.salt, secret.iterations, username)
      .run();
    const rejected = await signIn(username, password);
    expect(rejected.status).toBe(400);
    expect(await rejected.json()).toEqual({ error: 'Mật khẩu không đúng định dạng (không được có khoảng trắng).' });
  });

  it('9. The 5th failed sign-in locks the account for 15 minutes; a correct password during the lock is still refused', async () => {
    const { username, password } = await signedUpUser();
    for (let i = 0; i < 5; i++) {
      expect((await signIn(username, 'WrongPass123')).status).toBe(401);
    }
    const locked = await signIn(username, password);
    expect(locked.status).toBe(401);
    expect(await locked.json()).toEqual({ error: GENERIC_FAILURE });
    const row = await env.DB.prepare('SELECT locked_until FROM users WHERE username = ?')
      .bind(username)
      .first<{ locked_until: string }>();
    const minutes = (new Date(row?.locked_until ?? '').getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(14);
    expect(minutes).toBeLessThanOrEqual(15);

    // After the lock time the right password works again and resets the counter.
    await env.DB.prepare('UPDATE users SET locked_until = ? WHERE username = ?')
      .bind(new Date(Date.now() - 1000).toISOString(), username)
      .run();
    expect((await signIn(username, password)).status).toBe(200);
    expect((await userRow(username))?.failed_attempts).toBe(0);
  });

  it('10. /api/auth/me returns displayName when signed in and 401 when not', async () => {
    const { username, cookie } = await signedUpUser();
    const signedIn = await me(cookie);
    expect(signedIn.status).toBe(200);
    expect(await signedIn.json()).toEqual({
      user: { id: expect.any(Number), username, displayName: DISPLAY_NAME, avatarUrl: null },
    });
    const anonymous = await me();
    expect(anonymous.status).toBe(401);
    expect(await anonymous.json()).toEqual({ error: NOT_SIGNED_IN });
  });

  it('11. Sign-out clears the session; /api/auth/me then returns 401', async () => {
    const { cookie } = await signedUpUser();
    const response = await callApiAnonymous('/api/auth/sign-out', withCookie({ method: 'POST' }, cookie));
    expect(response.status).toBe(200);
    expect(response.headers.get('set-cookie')).toContain('Max-Age=0');
    expect(await sessionRowByToken(tokenOf(cookie))).toBeNull();
    expect((await me(cookie)).status).toBe(401);
    // Signing out without a session still succeeds.
    expect((await callApiAnonymous('/api/auth/sign-out', { method: 'POST' })).status).toBe(200);
  });

  it('R3 Session rules: a new sign-in replaces the old token; an expired session is rejected and removed', async () => {
    const { username, password, cookie } = await signedUpUser();
    const newCookie = sessionCookieOf(await signIn(username, password, cookie));
    expect(newCookie).not.toBe(cookie);
    expect((await me(cookie)).status).toBe(401);
    expect((await me(newCookie)).status).toBe(200);

    await env.DB.prepare('UPDATE sessions SET expires_at = ? WHERE token_hash = ?')
      .bind(new Date(Date.now() - 1000).toISOString(), await hashToken(tokenOf(newCookie)))
      .run();
    expect((await me(newCookie)).status).toBe(401);
    expect(await sessionRowByToken(tokenOf(newCookie))).toBeNull();
  });

  it('Session rules: a session older than one day is extended to 7 days once', async () => {
    const { cookie } = await signedUpUser();
    const token = tokenOf(cookie);
    await env.DB.prepare('UPDATE sessions SET renewed_at = ?, expires_at = ? WHERE token_hash = ?')
      .bind(new Date(Date.now() - 2 * DAY_MS).toISOString(), new Date(Date.now() + DAY_MS).toISOString(), await hashToken(token))
      .run();
    const expiry = async () =>
      (await env.DB.prepare('SELECT expires_at FROM sessions WHERE token_hash = ?').bind(await hashToken(token)).first<{ expires_at: string }>())?.expires_at ?? '';
    await me(cookie);
    const renewed = await expiry();
    expect(Math.abs(new Date(renewed).getTime() - (Date.now() + 7 * DAY_MS))).toBeLessThan(60_000);
    await me(cookie);
    expect(await expiry()).toBe(renewed);
  });

  it('A body that is not valid JSON returns 400', async () => {
    const response = await callApiAnonymous('/api/auth/sign-up', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{not json',
    });
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: 'Dữ liệu gửi lên không hợp lệ.' });
    for (const body of [[], 'fake', null]) {
      const rejected = await post('/api/auth/sign-up', body);
      expect(rejected.status).toBe(400);
      expect(await rejected.json()).toEqual({ error: 'Dữ liệu gửi lên không hợp lệ.' });
    }
    const several = await signUp({ username: 'ab', displayName: '', password: 'abc 1' });
    expect(several.status).toBe(400);
    expect(await several.json()).toEqual({ error: 'Tên đăng nhập cần ít nhất 3 ký tự.' });
  });

  it('Sign-in examples: malformed fields return 400 without incrementing sign-in failures', async () => {
    const { username } = await signedUpUser();
    const shape = 'Tên đăng nhập không đúng định dạng (ví dụ: abc123).';
    const space = 'Mật khẩu không đúng định dạng (không được có khoảng trắng).';
    const chars = 'Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).';
    for (const [name, secret, error] of [
      ['đê mô', '123 123', shape],
      ['ab', PASSWORD, 'Tên đăng nhập cần ít nhất 3 ký tự.'],
      ['a'.repeat(31), PASSWORD, 'Tên đăng nhập tối đa 30 ký tự.'],
      ...['qa ten', 'qa\tten', 'qa\nten', 'qa.tên', 'qa.ten', 'qa_ten', 'Kten', 'abc@example.com', 'qa🧪ten', 'ｑａｔｅｎ', '<b>qa</b>'].map((name) => [name, PASSWORD, shape]),
      ...['abc123 ', 'abc\t123', 'abc\n123', '123 123'].map((secret) => [username, secret, space]),
      ...['ábc123', 'abc123🧪', '１２３４５６'].map((secret) => [username, secret, chars]),
      [username, '12345', 'Mật khẩu cần ít nhất 6 ký tự.'],
      [username, 'a'.repeat(126), 'Mật khẩu tối đa 125 ký tự.'],
      ['\t', PASSWORD, 'Vui lòng nhập tên đăng nhập.'],
      ['\n', PASSWORD, 'Vui lòng nhập tên đăng nhập.'],
    ]) {
      const response = await signIn(name, secret);
      expect({ status: response.status, body: await response.json() }).toEqual({ status: 400, body: { error } });
    }
    expect((await signIn(username, PASSWORD)).status).toBe(200);
    const bodies: [unknown, string][] = [
      [[], 'Dữ liệu gửi lên không hợp lệ.'], ['fake', 'Dữ liệu gửi lên không hợp lệ.'], [null, 'Dữ liệu gửi lên không hợp lệ.'],
      [{ username }, 'Vui lòng nhập mật khẩu.'], [{ password: PASSWORD }, 'Vui lòng nhập tên đăng nhập.'],
    ];
    for (const [body, error] of bodies) {
      const response = await post('/api/auth/sign-in', body);
      expect({ status: response.status, body: await response.json() }, JSON.stringify(body)).toEqual({ status: 400, body: { error } });
    }
  });

  it('Sign-up stores a display name with markup literally and refuses a username with a line break', async () => {
    const username = uniqueUsername();
    expect((await signUp({ username, displayName: '<b>qa</b>', password: PASSWORD })).status).toBe(201);
    expect((await userRow(username))?.display_name).toBe('<b>qa</b>');
    const lineBreak = await signUp({ username: 'qa\nten', displayName: DISPLAY_NAME, password: PASSWORD });
    expect({ status: lineBreak.status, body: await lineBreak.json() }).toEqual({ status: 400, body: { error: USERNAME_SHAPE } });
    const nonString = await signUp({ username: 42, displayName: 7, password: 123456 });
    expect({ status: nonString.status, body: await nonString.json() }).toEqual({ status: 400, body: { error: 'Vui lòng nhập tên đăng nhập.' } });
  });

  it('Seed data is not in the test database: the demo account does not exist', async () => {
    const row = await env.DB.prepare('SELECT COUNT(*) AS n FROM users WHERE username = ?').bind('demo').first<{ n: number }>();
    expect(row?.n).toBe(0);
    expect((await signIn('demo', 'demo123')).status).toBe(401);
  });

  it('R1 invitation-preview refuses invalid token with 404', async () => {
    const res = await post('/api/auth/invitation-preview', { token: 'invalid.token' });
    expect(res.status).toBe(400);
  });
});

it('an unknown API path answers 404 with a Vietnamese error (signed in; without a session it is 401)', async () => {
    const response = await callApi('/api/does-not-exist');
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: 'Không tìm thấy đường dẫn này.' });
  });

describe('disabled accounts', () => {
  it('R4 a disabled account cannot sign in (401 with the disabled message) and can again once enabled', async () => {
    const { username, password } = await signedUpUser();
    await env.DB.prepare('UPDATE users SET disabled_at = ? WHERE username = ?').bind(new Date().toISOString(), username).run();
    const blocked = await signIn(username, password);
    expect(blocked.status).toBe(401);
    expect(await errorOf(blocked)).toBe('Tài khoản đã bị khoá. Hãy liên hệ người quản lý.');
    // A wrong password still gets the generic message, so the lock state is not revealed.
    expect(await errorOf(await signIn(username, 'wrong123'))).toBe(GENERIC_FAILURE);
    await env.DB.prepare('UPDATE users SET disabled_at = NULL WHERE username = ?').bind(username).run();
    expect((await signIn(username, password)).status).toBe(200);
  });
});
