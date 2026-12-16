// Layer 2: every row of template_dev/features/file-upload.md "Examples" (images) through /api/uploads and /api/account/avatar.
import { describe, expect, it } from 'vitest';

import { callApi } from '../../../core/tests/support/auth-helpers';
import { uniqueName } from '../../../core/tests/support/team-helpers';
import { PNG_SIGNATURE, imageBytes, uploadImage } from '../../../core/tests/support/example-helpers';

const NO_FILE = 'Vui lòng chọn một tệp.';
const NOT_AN_IMAGE = 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.';
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

async function account(): Promise<string> {
  const name = uniqueName('upx');
  await callApi('/api/auth/me', {}, name);
  return name;
}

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

describe('image type comes from the bytes', () => {
  it('JPEG, PNG, WEBP, GIF87a, GIF89a and PNG bytes named upload.bin are accepted', async () => {
    const name = await account();
    const cases: [number[], string][] = [
      [[0xff, 0xd8, 0xff, 0xe0], 'image/jpeg'],
      [PNG_SIGNATURE, 'image/png'],
      [[...ascii('RIFF'), 1, 0, 0, 0, ...ascii('WEBP')], 'image/webp'],
      [ascii('GIF87a'), 'image/gif'],
      [ascii('GIF89a'), 'image/gif'],
    ];
    for (const [signature, type] of cases) {
      const response = await uploadImage(name, imageBytes(24, signature), { purpose: 'avatar', type: 'image/jpeg' });
      expect([response.status, response.body.contentType], type).toEqual([201, type]);
    }
    const generic = await uploadImage(name, imageBytes(), { purpose: 'avatar', name: 'upload.bin', type: 'application/octet-stream' });
    expect([generic.status, generic.body.contentType]).toEqual([201, 'image/png']);
  });

  it('SVG, a PDF renamed to .png and a truncated PNG signature are refused', async () => {
    const name = await account();
    const bodies = [
      new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
      new TextEncoder().encode('%PDF-1.7 fake document'),
      new Uint8Array(PNG_SIGNATURE.slice(0, 4)),
    ];
    for (const bytes of bodies) {
      const response = await uploadImage(name, bytes, { purpose: 'avatar', name: 'x.png' });
      expect([response.status, response.body.error]).toEqual([400, NOT_AN_IMAGE]);
    }
  });
});

describe('the file part', () => {
  it('non-multipart, malformed multipart, a missing part, two file parts or an empty file → choose one file', async () => {
    const name = await account();
    const json = await callApi('/api/uploads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"purpose":"avatar"}' }, name);
    expect([json.status, ((await json.json()) as { error: string }).error]).toEqual([400, NO_FILE]);
    const malformed = await sendMultipart(name, 'not a multipart body', 'multipart/form-data; boundary=zzz');
    expect([malformed.status, malformed.body.error]).toEqual([400, NO_FILE]);
    const missing = multipart([{ name: 'purpose', value: 'avatar' }]);
    const noFile = await sendMultipart(name, missing.body, missing.type);
    expect([noFile.status, noFile.body.error]).toEqual([400, NO_FILE]);
    const two = multipart([{ name: 'purpose', value: 'avatar' }, { name: 'file', value: imageBytes(), filename: 'a.png' }, { name: 'file', value: imageBytes(), filename: 'b.png' }]);
    const twoFiles = await sendMultipart(name, two.body, two.type);
    expect([twoFiles.status, twoFiles.body.error]).toEqual([400, NO_FILE]);
    const empty = await uploadImage(name, new Uint8Array(0), { purpose: 'avatar' });
    expect([empty.status, empty.body.error]).toEqual([400, NO_FILE]);
  });

  // A part sent with filename="" reaches the Worker as a text field (runtime behaviour), so it is "no file";
  // the "anh" fallback is reached with a name that is empty after cleaning.
  it('a file name keeps only its last part, trimmed; empty after cleaning becomes "anh"; at most 100 code points', async () => {
    const name = await account();
    const cases: [string, string][] = [['../  ảnh.png ', 'ảnh.png'], ['   ', 'anh'], ['thu-muc/', 'anh'], ['🧪'.repeat(100), '🧪'.repeat(100)], ['🧪'.repeat(101), '🧪'.repeat(100)]];
    for (const [filename, stored] of cases) {
      const built = multipart([{ name: 'purpose', value: 'avatar' }, { name: 'file', value: imageBytes(), filename }]);
      const response = await sendMultipart(name, built.body, built.type);
      expect([response.status, response.body.originalName], filename.slice(0, 12)).toEqual([201, stored]);
    }
  });
});

describe('sizes', () => {
  it('avatar: 2,097,152 bytes accepted, 2,097,153 → 413 2 MB', async () => {
    const name = await account();
    expect((await uploadImage(name, imageBytes(2_097_152), { purpose: 'avatar' })).status).toBe(201);
    const big = await uploadImage(name, imageBytes(2_097_153), { purpose: 'avatar' });
    expect([big.status, big.body.error]).toEqual([413, 'Ảnh tối đa 2 MB.']);
  });

});
