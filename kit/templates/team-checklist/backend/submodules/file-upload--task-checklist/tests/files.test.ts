// Tests for images on R2 (SPEC "Quyết định vòng 5"): upload checks, avatar, comment pictures, permissions, cleanup.
import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:workers';
import { callApi } from '../../../core/tests/support/auth-helpers';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { createTask, makeScenario, sendJson } from '../../../core/tests/support/team-helpers';
import type { Scenario } from '../../../core/tests/support/team-helpers';

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const png = (size = 20) => {
  const bytes = new Uint8Array(size).fill(7);
  bytes.set(PNG);
  return bytes;
};

async function upload(as: string, purpose: string, bytes: Uint8Array, ws?: number, name = 'a.png') {
  const form = new FormData();
  form.set('purpose', purpose);
  form.set('file', new File([bytes as BlobPart], name, { type: 'image/png' }));
  const headers: Record<string, string> = ws === undefined ? {} : { 'X-Workspace-Id': String(ws) };
  const response = await callApi('/api/uploads', { method: 'POST', body: form, headers }, as);
  return { status: response.status, body: (await response.json()) as { id: number; url: string; error?: string } };
}

const keysInR2 = async () => (await env.FILES.list()).objects.map((o) => o.key);
const rowKey = async (id: number) => (await env.DB.prepare('SELECT r2_key FROM files WHERE id = ?').bind(id).first<{ r2_key: string }>())?.r2_key;

describe('upload checks', () => {

  it('needs a session and, for comment pictures, membership of the workspace', async () => {
    const s = await makeScenario();
    expect((await callApiAnonymous('/api/uploads', { method: 'POST' })).status).toBe(401);
    expect((await upload(s.outsider, 'comment', png(), s.ws)).status).toBe(403);
    expect((await upload(s.member, 'comment', png(), s.ws)).status).toBe(201);
  });
});

describe('avatar on R2', () => {

  it('refuses someone else\'s file or a comment picture as avatar', async () => {
    const s = await makeScenario();
    const first = await upload(s.member, 'avatar', png());
    await sendJson(s.member, 'PUT', '/api/account/avatar', { fileId: first.body.id });
    const members = (await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws)).body.items as unknown as { username: string; avatarUrl: string | null }[];
    expect(members.find((m) => m.username === s.member)?.avatarUrl).toBe(first.body.url);

    const theirs = await upload(s.owner, 'avatar', png());
    expect(await sendJson(s.member, 'PUT', '/api/account/avatar', { fileId: theirs.body.id })).toEqual({ status: 400, body: { error: 'Ảnh không hợp lệ.' } });
    const comment = await upload(s.member, 'comment', png(), s.ws);
    expect(await sendJson(s.member, 'PUT', '/api/account/avatar', { fileId: comment.body.id })).toEqual({ status: 400, body: { error: 'Ảnh không hợp lệ.' } });
    expect(await sendJson(s.member, 'PUT', '/api/account/avatar', {})).toEqual({ status: 400, body: { error: 'Ảnh không hợp lệ.' } });
  });
});

async function taskWithComment(s: Scenario, fileCount = 1) {
  const task = await createTask(s, { title: 'Có ảnh', assigneeId: undefined });
  const ids: number[] = [];
  for (let i = 0; i < fileCount; i += 1) ids.push((await upload(s.owner, 'comment', png(20 + i), s.ws)).body.id);
  const comment = await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { fileIds: ids }, s.ws);
  return { task, ids, comment };
}

describe('comment pictures', () => {
  it('a comment can hold only pictures; attachments are listed; max 4; empty is 400', async () => {
    const s = await makeScenario();
    const { task, ids, comment } = await taskWithComment(s, 2);
    expect(comment.status).toBe(201);
    const attachments = comment.body.attachments as unknown as { id: number; url: string }[];
    expect(attachments.map((a) => a.id)).toEqual(ids);
    expect(comment.body.body).toBe('');
    const list = await sendJson(s.manager, 'GET', `/api/tasks/${task.id}/comments`, undefined, s.ws);
    expect((list.body.items[0].attachments as unknown[]).length).toBe(2);
    expect((await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { body: ' ' }, s.ws)).body.error).toBe('Nhập bình luận hoặc gắn ảnh.');
    const five = [] as number[];
    for (let i = 0; i < 5; i += 1) five.push((await upload(s.owner, 'comment', png(), s.ws)).body.id);
    expect(await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { fileIds: five }, s.ws)).toEqual({ status: 400, body: { error: 'Mỗi bình luận tối đa 4 ảnh.' } });
    // A picture already attached cannot be attached again.
    expect(await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { fileIds: [ids[0]] }, s.ws)).toEqual({ status: 400, body: { error: 'Dữ liệu gửi lên không hợp lệ.' } });
  });

  it('only people who see the task read the picture; an outsider gets 404', async () => {
    const s = await makeScenario();
    const { ids } = await taskWithComment(s);
    expect((await callApi(`/api/files/${ids[0]}`, {}, s.manager)).status).toBe(200);
    expect((await callApi(`/api/files/${ids[0]}`, {}, s.outsider)).status).toBe(404);
    // A member sees only tasks given to them: this one is not.
    expect((await callApi(`/api/files/${ids[0]}`, {}, s.member)).status).toBe(404);
  });

  it('an unattached picture: only the uploader reads it and can delete it (including object storage)', async () => {
    const s = await makeScenario();
    const up = await upload(s.owner, 'comment', png(), s.ws);
    const key = (await rowKey(up.body.id)) as string;
    expect((await callApi(up.body.url, {}, s.manager)).status).toBe(404);
    expect((await callApi(up.body.url, {}, s.owner)).status).toBe(200);
    expect((await callApi(up.body.url, { method: 'DELETE' }, s.manager)).status).toBe(404);
    expect((await callApi(`/api/files/${up.body.id}`, { method: 'DELETE' }, s.owner)).status).toBe(200);
    expect(await keysInR2()).not.toContain(key);
  });

  it('deleting the comment, the task or the workspace removes the objects from storage', async () => {
    const s = await makeScenario();
    const one = await taskWithComment(s);
    const keyOne = (await rowKey(one.ids[0])) as string;
    expect((await sendJson(s.owner, 'DELETE', `/api/comments/${one.comment.body.id}`, undefined, s.ws)).status).toBe(200);
    expect(await keysInR2()).not.toContain(keyOne);
    expect(await rowKey(one.ids[0])).toBeUndefined();

    const two = await taskWithComment(s);
    const keyTwo = (await rowKey(two.ids[0])) as string;
    await sendJson(s.owner, 'DELETE', `/api/tasks/${two.task.id}`, undefined, s.ws);
    expect(await keysInR2()).not.toContain(keyTwo);
    expect(await rowKey(two.ids[0])).toBeUndefined();

    const three = await taskWithComment(s);
    const keyThree = (await rowKey(three.ids[0])) as string;
    const ws = await sendJson(s.owner, 'GET', '/api/workspace', undefined, s.ws);
    await sendJson(s.owner, 'DELETE', '/api/workspace', { confirmName: ws.body.name }, s.ws);
    expect(await keysInR2()).not.toContain(keyThree);
  });

  it('cleans unattached pictures older than 24 hours when someone uploads', async () => {
    const s = await makeScenario();
    const old = await upload(s.owner, 'comment', png(), s.ws);
    const key = (await rowKey(old.body.id)) as string;
    await env.DB.prepare('UPDATE files SET created_at = ? WHERE id = ?').bind(new Date(Date.now() - 25 * 3600 * 1000).toISOString(), old.body.id).run();
    await upload(s.owner, 'comment', png(), s.ws);
    expect(await keysInR2()).not.toContain(key);
  });
});
