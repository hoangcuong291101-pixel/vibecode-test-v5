// Layer 2: every row of template_dev/features/file-upload.md "Examples" (images) through /api/uploads and /api/account/avatar.
import { describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { callApi } from '../../../core/tests/support/auth-helpers';
import { makeScenario, sendJson } from '../../../core/tests/support/team-helpers';
import { INVALID, NO_WORKSPACE, expectError, imageBytes, uploadImage } from '../../../core/tests/support/example-helpers';

// A multipart body built by hand so its exact length (and Content-Length) is known.
function multipart(parts: { name: string; value: string | Uint8Array; filename?: string }[], padTo?: number): { body: Uint8Array; type: string } {
  const boundary = 'xBOUNDARYx';
  const encoder = new TextEncoder();
  const build = (pad: string) => {
    const chunks: Uint8Array[] = [];
    const all = pad ? [{ name: 'pad', value: pad }, ...parts] : parts;
    for (const part of all) {
      const file = 'filename' in part && part.filename !== undefined ? `; filename="${part.filename}"\r\nContent-Type: image/png` : '';
      chunks.push(encoder.encode(`--${boundary}\r\nContent-Disposition: form-data; name="${part.name}"${file}\r\n\r\n`));
      chunks.push(typeof part.value === 'string' ? encoder.encode(part.value) : part.value);
      chunks.push(encoder.encode('\r\n'));
    }
    chunks.push(encoder.encode(`--${boundary}--\r\n`));
    const body = new Uint8Array(chunks.reduce((sum, chunk) => sum + chunk.length, 0));
    let offset = 0;
    for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.length; }
    return body;
  };
  let body = build('');
  if (padTo !== undefined) {
    const overhead = build('x').length - 1;
    body = build('x'.repeat(padTo - overhead));
  }
  return { body, type: `multipart/form-data; boundary=${boundary}` };
}

async function sendMultipart(as: string, body: BodyInit, type: string, headers: Record<string, string> = {}) {
  const response = await callApi('/api/uploads', { method: 'POST', body, headers: { 'content-type': type, ...headers } }, as);
  return { status: response.status, body: (await response.json()) as { error?: string; id?: number; contentType?: string; originalName?: string } };
}

describe('the file part', () => {

  it('purpose avatar or comment is accepted; missing, repeated or capitalised is invalid', async () => {
    const s = await makeScenario();
    expect((await uploadImage(s.member, imageBytes(), { purpose: 'avatar' })).status).toBe(201);
    expect((await uploadImage(s.member, imageBytes(), { purpose: 'comment', ws: s.ws })).status).toBe(201);
    for (const purpose of [null, ['avatar', 'avatar'], 'Avatar', 'document']) {
      const response = await uploadImage(s.member, imageBytes(), { purpose, ws: s.ws });
      expect([response.status, response.body.error], JSON.stringify(purpose)).toEqual([400, INVALID]);
    }
  });

  // A part sent with filename="" reaches the Worker as a text field (runtime behaviour), so it is "no file";
  // the "anh" fallback is reached with a name that is empty after cleaning.

});

describe('sizes', () => {

  it('comment: 5,242,880 bytes accepted, 5,242,881 → 413 5 MB', async () => {
    const s = await makeScenario();
    expect((await uploadImage(s.owner, imageBytes(5_242_880), { ws: s.ws })).status).toBe(201);
    const big = await uploadImage(s.owner, imageBytes(5_242_881), { ws: s.ws });
    expect([big.status, big.body.error]).toEqual([413, 'Ảnh tối đa 5 MB.']);
  });

  it('declared length: 5,308,417 → 413 even for a small file; 5,308,416 or no header → the real file decides', async () => {
    const s = await makeScenario();
    const parts = [{ name: 'purpose', value: 'comment' }, { name: 'file', value: imageBytes(), filename: 'a.png' }];
    const header = { 'X-Workspace-Id': String(s.ws) };
    const over = multipart(parts, 5_308_417);
    expect(over.body.length).toBe(5_308_417);
    const refused = await sendMultipart(s.owner, over.body, over.type, { ...header, 'content-length': String(over.body.length) });
    expect([refused.status, refused.body.error]).toEqual([413, 'Ảnh tối đa 5 MB.']);
    const limit = multipart(parts, 5_308_416);
    expect(limit.body.length).toBe(5_308_416);
    const accepted = await sendMultipart(s.owner, limit.body, limit.type, { ...header, 'content-length': String(limit.body.length) });
    expect(accepted.status).toBe(201);
    const small = multipart(parts);
    const stream = new ReadableStream<Uint8Array>({ start(controller) { controller.enqueue(small.body); controller.close(); } });
    const noLength = await sendMultipart(s.owner, stream, small.type, header);
    expect(noLength.status).toBe(201);
  });
});

describe('workspace of a comment picture', () => {
  it('a member uploads; a missing header, 0 or a foreign workspace is 403 no-workspace', async () => {
    const s = await makeScenario();
    expect((await uploadImage(s.member, imageBytes(), { ws: s.ws })).status).toBe(201);
    const foreign = (await sendJson(s.outsider, 'POST', '/api/workspaces', { name: 'Riêng' })).body.id;
    for (const ws of [undefined, '0', 'abc', String(foreign)]) {
      const response = await uploadImage(s.member, imageBytes(), { ws });
      expect(response, String(ws)).toEqual({ status: 403, body: { error: NO_WORKSPACE, code: 'no-workspace' } });
    }
  });
});

describe('avatar fileId', () => {
  it('an owned avatar is accepted; missing, "1", 0, 1.5 or someone else\'s image → Ảnh không hợp lệ.', async () => {
    const s = await makeScenario();
    const mine = await uploadImage(s.member, imageBytes(), { purpose: 'avatar' });
    const theirs = await uploadImage(s.owner, imageBytes(), { purpose: 'avatar' });
    const comment = await uploadImage(s.member, imageBytes(), { ws: s.ws });
    for (const body of [{}, { fileId: '1' }, { fileId: 0 }, { fileId: 1.5 }, { fileId: null }, { fileId: theirs.body.id }, { fileId: comment.body.id }]) {
      await expectError(s.member, 'PUT', '/api/account/avatar', body, 400, 'Ảnh không hợp lệ.');
    }
    for (const raw of ['[]', '"text"']) {
      const response = await callApi('/api/account/avatar', { method: 'PUT', headers: { 'content-type': 'application/json' }, body: raw }, s.member);
      expect([response.status, ((await response.json()) as { error: string }).error]).toEqual([400, INVALID]);
    }
    const saved = await sendJson(s.member, 'PUT', '/api/account/avatar', { fileId: mine.body.id });
    expect(saved.status).toBe(200);
    expect(saved.body.user.avatarUrl).toBe(`/api/files/${mine.body.id}`);
    const row = await env.DB.prepare('SELECT avatar_file_id FROM users WHERE username = ?').bind(s.member).first<{ avatar_file_id: number }>();
    expect(row?.avatar_file_id).toBe(mine.body.id);
  });
});
