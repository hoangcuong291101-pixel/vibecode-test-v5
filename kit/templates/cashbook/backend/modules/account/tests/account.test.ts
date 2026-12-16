// Tests for the account page API (SPEC "Quyết định vòng 4"): names, password, profile picture (see files.test.ts);.
import { describe, it, expect } from 'vitest';
import { callApiAnonymous, jsonBody, request } from '../../../core/tests/support/helpers';
import { callApi } from '../../../core/tests/support/auth-helpers';
import { sendJson, uniqueName } from '../../../core/tests/support/team-helpers';

const PASSWORD = 'TestPassword123';
describe('account', () => {
  it('R1 changes the display name and the username; a taken username is 409', async () => {
    const name = uniqueName('acc');
    const other = uniqueName('oth');
    await callApi('/api/auth/me', {}, other);
    await callApi('/api/auth/me', {}, name);
    const renamed = await sendJson(name, 'PATCH', '/api/account', { displayName: 'Tên mới' });
    expect(renamed.status).toBe(200);
    expect(renamed.body.user.displayName).toBe('Tên mới');
    expect(await sendJson(name, 'PATCH', '/api/account', { username: other })).toEqual({ status: 409, body: { error: 'Tên đăng nhập đã có người dùng' } });
    expect(await sendJson(name, 'PATCH', '/api/account', { username: 'ab' })).toEqual({ status: 400, body: { error: 'Tên đăng nhập cần ít nhất 3 ký tự.' } });
    expect(await sendJson(name, 'PATCH', '/api/account', {})).toEqual({ status: 400, body: { error: 'Không có thông tin nào để cập nhật.' } });
    const moved = uniqueName('mov');
    const changed = await sendJson(name, 'PATCH', '/api/account', { username: moved.toUpperCase() });
    expect(changed.body.user.username).toBe(moved);
    const again = await request('/api/auth/sign-in', jsonBody('POST', { username: moved, password: PASSWORD }));
    expect(again.status).toBe(200);
  });

  it('R2 changes the password: wrong current is 400, the right one signs in with the new password and ends other sessions', async () => {
    const name = uniqueName('pwd');
    await callApi('/api/auth/me', {}, name);
    const otherDevice = await request('/api/auth/sign-in', jsonBody('POST', { username: name, password: PASSWORD }));
    const otherCookie = (otherDevice.headers.get('set-cookie') ?? '').split(';')[0];
    expect((await request('/api/auth/me', {}, otherCookie)).status).toBe(200);

    const wrong = await sendJson(name, 'POST', '/api/account/password', { currentPassword: 'nope-nope', newPassword: 'NewPassword1' });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error).toBe('Mật khẩu hiện tại không đúng.');
    expect(await sendJson(name, 'POST', '/api/account/password', { currentPassword: PASSWORD, newPassword: '123' })).toEqual({ status: 400, body: { error: 'Mật khẩu cần ít nhất 6 ký tự.' } });
    expect((await sendJson(name, 'POST', '/api/account/password', { currentPassword: PASSWORD, newPassword: 'NewPassword1' })).status).toBe(200);

    expect((await request('/api/auth/me', {}, otherCookie)).status).toBe(401);
    expect((await callApi('/api/auth/me', {}, name)).status).toBe(200);
    const oldLogin = await callApiAnonymous('/api/auth/sign-in', jsonBody('POST', { username: name, password: PASSWORD }));
    expect(oldLogin.status).toBe(401);
    const newLogin = await callApiAnonymous('/api/auth/sign-in', jsonBody('POST', { username: name, password: 'NewPassword1' }));
    expect(newLogin.status).toBe(200);
  });
});

describe('avatar', () => {
  it('R2 avatar: missing file is refused on PUT and DELETE clears avatar', async () => {
    const name = uniqueName('acc');
    await sendJson(name, 'PATCH', '/api/account', { displayName: 'Ảnh' });
    expect((await sendJson(name, 'PUT', '/api/account/avatar', { fileId: 999999 })).status).toBe(400);
    expect((await sendJson(name, 'DELETE', '/api/account/avatar')).status).toBe(200);
  });
});
