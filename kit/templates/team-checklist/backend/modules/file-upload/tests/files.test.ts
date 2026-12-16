// Tests for images on R2 (SPEC "Quyết định vòng 5"): upload checks, avatar, comment pictures, permissions, cleanup.
import { describe, it, expect } from 'vitest';
import { env } from 'cloudflare:workers';
import { callApi } from '../../../core/tests/support/auth-helpers';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { sendJson, uniqueName } from '../../../core/tests/support/team-helpers';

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

it('clears the avatar reference when its file row is deleted', async () => {
  const name = uniqueName('avatar');
  const file = await upload(name, 'avatar', png());
  const saved = await sendJson(name, 'PUT', '/api/account/avatar', { fileId: file.body.id });
  expect(saved.status).toBe(200);
  await env.DB.prepare('DELETE FROM files WHERE id = ?').bind(file.body.id).run();
  expect(await env.DB.prepare('SELECT avatar_file_id FROM users WHERE username = ?').bind(name).first())
    .toEqual({ avatar_file_id: null });
});

describe('upload checks', () => {
  it('R1 refuses a wrong type (400), an oversize file (413), and no file (400)', async () => {
    const name = uniqueName('up');
    const html = new TextEncoder().encode('<html><script>alert(1)</script></html>');
    const bad = await upload(name, 'avatar', html, undefined, 'x.png');
    expect([bad.status, bad.body.error]).toEqual([400, 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.']);
    const big = await upload(name, 'avatar', png(2 * 1024 * 1024 + 1));
    expect([big.status, big.body.error]).toEqual([413, 'Ảnh tối đa 2 MB.']);
    const huge = await upload(name, 'avatar', png(6 * 1024 * 1024));
    expect([huge.status, huge.body.error]).toEqual([413, 'Ảnh tối đa 5 MB.']);
    const none = await callApi('/api/uploads', { method: 'POST', body: new FormData() }, name);
    expect(none.status).toBe(400);
    expect(((await none.json()) as { error: string }).error).toBe('Vui lòng chọn một tệp.');
    expect((await upload(name, 'document', png())).body.error).toBe('Dữ liệu gửi lên không hợp lệ.');
  });

  it('refuses a declared Content-Length over the limit before reading the body', async () => {
    const name = uniqueName('cl');
    const response = await callApi('/api/uploads', { method: 'POST', headers: { 'content-type': 'multipart/form-data; boundary=x', 'content-length': String(9 * 1024 * 1024) }, body: 'x' }, name);
    expect(response.status).toBe(413);
  });

});

describe('avatar on R2', () => {
  it('R2 serves the picture with safe headers; a new one removes the old object; delete empties R2', async () => {
    const s = { member: uniqueName('mem'), owner: uniqueName('own') };
    const first = await upload(s.member, 'avatar', png());
    expect(first.status).toBe(201);
    expect(first.body.url).toBe(`/api/files/${first.body.id}`);
    const put = await sendJson(s.member, 'PUT', '/api/account/avatar', { fileId: first.body.id });
    expect(put.status).toBe(200);
    expect(put.body.user.avatarUrl).toBe(first.body.url);
    const firstKey = (await rowKey(first.body.id)) as string;
    expect(await keysInR2()).toContain(firstKey);

    const got = await callApi(`/api/files/${first.body.id}`, {}, s.owner);
    expect(got.status).toBe(200);
    expect(got.headers.get('content-type')).toBe('image/png');
    expect(got.headers.get('x-content-type-options')).toBe('nosniff');
    expect(got.headers.get('cache-control')).toBe('private, max-age=31536000, immutable');
    expect(new Uint8Array(await got.arrayBuffer()).slice(0, 4)).toEqual(new Uint8Array(PNG.slice(0, 4)));
    expect((await callApiAnonymous(first.body.url)).status).toBe(401);
    const second = await upload(s.member, 'avatar', png(30));
    expect((await sendJson(s.member, 'PUT', '/api/account/avatar', { fileId: second.body.id })).body.user.avatarUrl).toBe(second.body.url);
    const keys = await keysInR2();
    expect(keys).not.toContain(firstKey);
    expect(keys).toContain((await rowKey(second.body.id)) as string);
    expect((await callApi(`/api/files/${first.body.id}`, {}, s.owner)).status).toBe(404);

    const unattached = await upload(s.member, 'avatar', png());
    expect((await callApi(`/api/files/${unattached.body.id}`, { method: 'DELETE' }, s.member)).status).toBe(200);

    const secondKey = (await rowKey(second.body.id)) as string;
    const removed = await sendJson(s.member, 'DELETE', '/api/account/avatar');
    expect(removed.body.user.avatarUrl).toBeNull();
    expect(await keysInR2()).not.toContain(secondKey);
    expect(await rowKey(second.body.id)).toBeUndefined();
  });

});
