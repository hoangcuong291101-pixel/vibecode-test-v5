import { describe, expect, it } from 'vitest';
import { callApiAnonymous, jsonBody } from '../support/helpers';
import { sendJson, send } from '../support/call-api';

const uniqueName = (prefix: string) => `${prefix}${Math.random().toString(36).slice(2, 8)}`;

describe('account routes', () => {
  it('rejects unauthenticated requests with 401', async () => {
    const r1 = await callApiAnonymous('/api/account', jsonBody('PATCH', { displayName: 'A' }));
    expect(r1.status).toBe(401);

    const r2 = await callApiAnonymous(
      '/api/account/password',
      jsonBody('POST', { currentPassword: 'TestPassword123', newPassword: 'NewPassword123' }),
    );
    expect(r2.status).toBe(401);
  });

  it('updates displayName & username and rejects duplicate username with 409', async () => {
    const u1 = uniqueName('acc1');
    const u2 = uniqueName('acc2');
    await send(u1, 'GET', '/api/wallets');
    await send(u2, 'GET', '/api/wallets');

    const updName = await sendJson(u1, 'PATCH', '/api/account', { displayName: 'Nguyễn Văn A' });
    expect(updName.status).toBe(200);
    expect(updName.body.user.displayName).toBe('Nguyễn Văn A');

    const nextUsername = uniqueName('renamed');
    const updUser = await sendJson(u1, 'PATCH', '/api/account', { username: nextUsername });
    expect(updUser.status).toBe(200);
    expect(updUser.body.user.username).toBe(nextUsername);

    const dupUser = await sendJson(u1, 'PATCH', '/api/account', { username: u2 });
    expect(dupUser.status).toBe(409);

    const bad = await sendJson(u1, 'PATCH', '/api/account', { displayName: '   ' });
    expect(bad.status).toBe(400);
  });

  it('changes password after verifying currentPassword and allows sign-in with new password', async () => {
    const user = uniqueName('pwuser');
    await send(user, 'GET', '/api/wallets');

    const wrong = await sendJson(user, 'POST', '/api/account/password', {
      currentPassword: 'WrongPassword1',
      newPassword: 'NewPassword123',
    });
    expect(wrong.status).toBe(400);
    expect(wrong.body.error).toBe('Mật khẩu hiện tại không đúng.');

    const ok = await sendJson(user, 'POST', '/api/account/password', {
      currentPassword: 'TestPassword123',
      newPassword: 'NewPassword123',
    });
    expect(ok.status).toBe(200);

    const loginNew = await callApiAnonymous(
      '/api/auth/sign-in',
      jsonBody('POST', { username: user, password: 'NewPassword123' }),
    );
    expect(loginNew.status).toBe(200);
  });
});
