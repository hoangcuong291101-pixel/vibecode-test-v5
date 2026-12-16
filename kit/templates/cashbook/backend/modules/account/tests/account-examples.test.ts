// Layer 2: every row of template_dev/features/account-settings.md "Examples" through PATCH /api/account and POST /api/account/password.
import { describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { callApiAnonymous, jsonBody } from '../../../core/tests/support/helpers';
import { callApi } from '../../../core/tests/support/auth-helpers';
import { sendJson, uniqueName } from '../../../core/tests/support/team-helpers';
import { expectError, expectNotAnObjectRefused, times } from '../../../core/tests/support/example-helpers';
import { hashPassword } from '../../../core/lib/password';

const PASSWORD = 'TestPassword123';
const SHAPE = 'Tên đăng nhập không đúng định dạng (ví dụ: abc123).';
const SPACE = 'Mật khẩu không đúng định dạng (không được có khoảng trắng).';
const CHARS = 'Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).';

async function newAccount(prefix = 'acx'): Promise<string> {
  const name = uniqueName(prefix);
  await callApi('/api/auth/me', {}, name);
  return name;
}

const userRow = (id: number) => env.DB.prepare('SELECT username, display_name FROM users WHERE id = ?').bind(id)
  .first<{ username: string; display_name: string }>();

describe('profile: display name', () => {
  it('trims, accepts 50 code points, refuses empty and 51', async () => {
    const name = await newAccount();
    const trimmed = await sendJson(name, 'PATCH', '/api/account', { displayName: ' Thu Hà ' });
    expect(trimmed.status).toBe(200);
    expect(trimmed.body.user.displayName).toBe('Thu Hà');
    for (const displayName of [times('x', 50), times('🧪', 50), '<b>qa</b>']) {
      const saved = await sendJson(name, 'PATCH', '/api/account', { displayName });
      expect(saved.body.user.displayName, displayName).toBe(displayName);
    }
    for (const displayName of ['', '   ', '\t']) await expectError(name, 'PATCH', '/api/account', { displayName }, 400, 'Vui lòng nhập tên hiển thị.');
    for (const displayName of [times('x', 51), times('🧪', 51)]) await expectError(name, 'PATCH', '/api/account', { displayName }, 400, 'Tên hiển thị tối đa 50 ký tự.');
  });
});

describe('profile: username', () => {
  it('stores a changed name trimmed and lowercased', async () => {
    const name = await newAccount();
    const wanted = uniqueName('thuha');
    const saved = await sendJson(name, 'PATCH', '/api/account', { username: ` ${wanted.toUpperCase()} ` });
    expect(saved.status).toBe(200);
    expect(saved.body.user.username).toBe(wanted);
  });

  it('refuses every wrong shape with its exact sentence and changes nothing', async () => {
    const name = await newAccount();
    const rows: [string, string][] = [
      ['', 'Vui lòng nhập tên đăng nhập.'], ['   ', 'Vui lòng nhập tên đăng nhập.'],
      ['ab', 'Tên đăng nhập cần ít nhất 3 ký tự.'], [times('a', 31), 'Tên đăng nhập tối đa 30 ký tự.'],
      ...['thu ha', 'thu\tha', 'thu\nha', 'thu.hà', 'thu.ha', 'thu_ha', 'thu-ha', 'thu@ha', 'thu🧪', 'ｔｈｕｈａ', '<b>qa</b>'].map((value): [string, string] => [value, SHAPE]),
    ];
    for (const [username, error] of rows) await expectError(name, 'PATCH', '/api/account', { username }, 400, error);
    expect((await sendJson(name, 'GET', '/api/auth/me')).body.user.username).toBe(name);
  });

  it("another user's name in other case is 409", async () => {
    const other = await newAccount('oth');
    const name = await newAccount();
    await expectError(name, 'PATCH', '/api/account', { username: other.toUpperCase() }, 409, 'Tên đăng nhập đã có người dùng');
  });

  it('an unchanged legacy name made before the rules is accepted as is', async () => {
    const name = await newAccount();
    const me = await sendJson(name, 'GET', '/api/auth/me');
    const legacy = `legacy-${me.body.user.id}`;
    await env.DB.prepare('UPDATE users SET username = ? WHERE id = ?').bind(legacy, me.body.user.id).run();
    const saved = await sendJson(name, 'PATCH', '/api/account', { username: legacy, displayName: 'Cũ' });
    expect(saved.status).toBe(200);
    expect(await userRow(me.body.user.id)).toEqual({ username: legacy, display_name: 'Cũ' });
  });

  it('several wrong fields report the display name first; {} and non-object bodies are refused', async () => {
    const name = await newAccount();
    await expectError(name, 'PATCH', '/api/account', { displayName: '', username: 'ab' }, 400, 'Vui lòng nhập tên hiển thị.');
    await expectError(name, 'PATCH', '/api/account', {}, 400, 'Không có thông tin nào để cập nhật.');
    await expectNotAnObjectRefused(name, 'PATCH', '/api/account');
  });
});

describe('change password', () => {
  const change = (name: string, currentPassword: unknown, newPassword: unknown) =>
    sendJson(name, 'POST', '/api/account/password', { currentPassword, newPassword });

  it('current password: empty → required sentence; wrong → server sentence and nothing changes', async () => {
    const name = await newAccount();
    await expectError(name, 'POST', '/api/account/password', { currentPassword: '', newPassword: 'abc123' }, 400, 'Vui lòng nhập mật khẩu hiện tại.');
    await expectError(name, 'POST', '/api/account/password', { newPassword: 'abc123' }, 400, 'Vui lòng nhập mật khẩu hiện tại.');
    await expectError(name, 'POST', '/api/account/password', { currentPassword: 'wrong-one', newPassword: 'abc123' }, 400, 'Mật khẩu hiện tại không đúng.');
    const oldLogin = await callApiAnonymous('/api/auth/sign-in', jsonBody('POST', { username: name, password: PASSWORD }));
    expect(oldLogin.status).toBe(200);
  });

  it('an old password with a space, typed exactly, is accepted as the current password', async () => {
    const name = await newAccount();
    const secret = await hashPassword('old secret');
    await env.DB.prepare('UPDATE users SET password_hash = ?, password_salt = ?, password_iterations = ? WHERE username = ?')
      .bind(secret.hash, secret.salt, secret.iterations, name).run();
    expect((await change(name, 'old secret', 'Moi123')).status).toBe(200);
    const login = await callApiAnonymous('/api/auth/sign-in', jsonBody('POST', { username: name, password: 'Moi123' }));
    expect(login.status).toBe(200);
  });

  it('new password: every password row of auth gives the same sentence', async () => {
    const name = await newAccount();
    const rows: [string, string][] = [
      ['', 'Vui lòng nhập mật khẩu mới.'],
      ['abc12', 'Mật khẩu cần ít nhất 6 ký tự.'], ['a', 'Mật khẩu cần ít nhất 6 ký tự.'], [times('a', 126), 'Mật khẩu tối đa 125 ký tự.'],
      ...['      ', ' abc123', 'abc123 ', 'abc 123', 'abc\t123', 'abc\n123', ' ' + times('a', 127)].map((value): [string, string] => [value, SPACE]),
      ...['ábc123', 'matkhẩu1', 'Đ12345', 'a\u0301bc123', 'abc123🧪', 'пароль1', '１２３４５６', 'abc123€', times('a', 127) + 'á']
        .map((value): [string, string] => [value, CHARS]),
    ];
    for (const [newPassword, error] of rows) {
      await expectError(name, 'POST', '/api/account/password', { currentPassword: PASSWORD, newPassword }, 400, error);
    }
    await expectError(name, 'POST', '/api/account/password', { currentPassword: PASSWORD }, 400, 'Vui lòng nhập mật khẩu mới.');
    await expectNotAnObjectRefused(name, 'POST', '/api/account/password');
  });

  it('new password: the accepted rows of auth are accepted, including both length limits', async () => {
    const name = await newAccount();
    let current = PASSWORD;
    for (const next of ['abc123', 'abC123', times('a', 124) + '1', 'UPPER1']) {
      const response = await change(name, current, next);
      expect(response.status, next).toBe(200);
      current = next;
    }
  });
});
