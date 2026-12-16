import { insertBatch, findByNonce, makeSignupToken } from '../../../modules/team-workspace/index';
import { env } from 'cloudflare:workers';
import { expect, it } from 'vitest';
import { makeScenario, sendJson, uniqueName, userId } from '../../../core/tests/support/team-helpers';
import { callApi } from '../../../core/tests/support/auth-helpers';
import { jsonBody, request } from '../../../core/tests/support/helpers';

it('looks up exact accounts and registers once from a username-bound invite', async () => {
  const s = await makeScenario();
  const name = uniqueName('new');
  const known = uniqueName('guest');
  await callApi('/api/auth/me', {}, known);
  const path = '/api/workspace/invitations';
  expect((await sendJson(s.member, 'POST', '/api/workspace/invitations/lookup', { username: known }, s.ws)).status).toBe(403);
  expect((await sendJson(s.owner, 'POST', path + '/lookup', { username: '@' + known }, s.ws)).body.user).toMatchObject({ username: known });
  expect((await sendJson(s.owner, 'POST', path + '/lookup', { username: name }, s.ws)).body.user).toBeNull();
  const sent = await sendJson(s.owner, 'POST', path, { usernames: [known, name] }, s.ws);
  expect(sent.status).toBe(201);
  const pending = sent.body.items.find(row => row.username === name);
  const token = String(pending?.signupToken);
  const preview = () => request('/api/auth/invitation-preview', jsonBody('POST', { token }));
  expect(await (await preview()).json()).toMatchObject({ username: name, workspaceName: 'Nhóm thử' });
  const data = { username: uniqueName('other'), displayName: 'Người mới', password: 'demo123', inviteToken: token };
  expect((await request('/api/auth/sign-up', jsonBody('POST', data))).status).toBe(400);
  const registered = await request('/api/auth/sign-up', jsonBody('POST', { ...data, username: name }));
  expect(registered.status).toBe(201);
  const cookie = registered.headers.get('set-cookie')?.split(';')[0] ?? '';
  const incoming = await request('/api/invitations', {}, cookie);
  expect(await incoming.json()).toMatchObject({ items: [{ invitee: { username: name } }] });
  expect((await preview()).status).toBe(404);
});

it('validates batches, revokes links, and never sends the rest of a rejected batch', async () => {
  const s = await makeScenario();
  const name = uniqueName('new');
  const path = '/api/workspace/invitations';
  const invite = (usernames: string[]) => sendJson(s.owner, 'POST', path, { usernames }, s.ws);
  expect((await invite([])).body.error).toBe('Hãy thêm ít nhất một người.');
  expect((await invite([name, `@${name.toUpperCase()}`])).body.error).toBe('Tên đăng nhập đã có trong danh sách.');
  expect((await invite(Array.from({ length: 21 }, (_, i) => `new${i}`))).body.error).toBe('Chỉ mời tối đa 20 người mỗi lần.');
  expect((await invite([name, s.member])).status).toBe(409);
  expect((await sendJson(s.owner, 'GET', path, undefined, s.ws)).body.items).toHaveLength(0);
  const sent = await invite([name]);
  const row = sent.body.items[0];
  const token = String(row.signupToken);
  const malformed = await request('/api/auth/invitation-preview', jsonBody('POST', { token: 'sai-ma' }));
  expect(malformed.status).toBe(400);
  expect(await malformed.json()).toEqual({ error: 'Liên kết mời không còn hiệu lực.' });
  const tampered = token.slice(0, -1) + (token.endsWith('0') ? '1' : '0');
  expect((await request('/api/auth/invitation-preview', jsonBody('POST', { token: tampered }))).status).toBe(404);
  expect((await sendJson(s.owner, 'DELETE', `${path}/${row.id}`, undefined, s.ws)).status).toBe(200);
  expect((await request('/api/auth/invitation-preview', jsonBody('POST', { token }))).status).toBe(404);
});

it('keeps a legacy signup invitation revocable and hides its unusable signup link', async () => {
  const s = await makeScenario();
  const nonce = crypto.randomUUID();
  const username = 'old.name';
  await insertBatch(env.DB, {
    workspaceId: s.ws,
    invitedBy: await userId(s.owner),
    now: new Date().toISOString(),
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
  }, [{ username, userId: null, nonce }]);
  const invite = await findByNonce(env.DB, nonce);
  expect(invite).not.toBeNull();
  if (!invite) throw new Error('Missing test invitation');
  const token = await makeSignupToken(env.DB, invite);

  const path = '/api/workspace/invitations';
  const pending = await sendJson(s.owner, 'GET', path, undefined, s.ws);
  expect(pending.body.items).toContainEqual(expect.objectContaining({ username, signupToken: null }));
  const preview = await request('/api/auth/invitation-preview', jsonBody('POST', { token }));
  expect(preview.status).toBe(404);
  expect(await preview.json()).toEqual({ error: 'Liên kết mời không còn hiệu lực.' });
  expect((await sendJson(s.owner, 'DELETE', `${path}/-${invite.id}`, undefined, s.ws)).status).toBe(200);
});

it('rejects expired invitations on preview and sign-up and hides their token in list', async () => {
  const s = await makeScenario();
  const nonce = crypto.randomUUID();
  const username = uniqueName('exp');
  await insertBatch(env.DB, {
    workspaceId: s.ws,
    invitedBy: await userId(s.owner),
    now: new Date(Date.now() - 120_000).toISOString(),
    expiresAt: new Date(Date.now() - 60_000).toISOString(),
  }, [{ username, userId: null, nonce }]);
  const invite = await findByNonce(env.DB, nonce);
  expect(invite).not.toBeNull();
  if (!invite) throw new Error('Missing expired test invitation');
  const token = await makeSignupToken(env.DB, invite);

  const pending = await sendJson(s.owner, 'GET', '/api/workspace/invitations', undefined, s.ws);
  expect(pending.body.items).toContainEqual(expect.objectContaining({ username, signupToken: null }));

  const preview = await request('/api/auth/invitation-preview', jsonBody('POST', { token }));
  expect(preview.status).toBe(404);
  expect(await preview.json()).toEqual({ error: 'Liên kết mời không còn hiệu lực.' });

  const signUp = await request('/api/auth/sign-up', jsonBody('POST', {
    username,
    displayName: 'Hết hạn',
    password: 'demo123',
    inviteToken: token,
  }));
  expect(signUp.status).toBe(404);
  expect(await signUp.json()).toEqual({ error: 'Liên kết mời không còn hiệu lực.' });
});
