import { expect } from 'vitest';
import { env } from 'cloudflare:workers';
import { callApi } from './auth-helpers';
import { sendJson } from './team-helpers';
import type { Json } from './team-helpers';

// Helpers for the "Examples" route tests: exact error sentences, raw bodies and fast row inserts.
export const INVALID = 'Dữ liệu gửi lên không hợp lệ.';
export const UPDATE_EMPTY = 'Không có thông tin nào để cập nhật.';
export const NO_WORKSPACE = 'Bạn không còn ở trong nhóm này.';

// Bodies that are not a JSON object: an array, a string, broken JSON.
export const NOT_AN_OBJECT = ['[]', '"text"', '{broken'];

export const times = (text: string, count: number) => text.repeat(count);

// Sends a raw body exactly as given.
export async function sendRaw(as: string, method: string, path: string, body: string, ws?: number): Promise<{ status: number; body: Json }> {
  const headers: Record<string, string> = { 'content-type': 'application/json' };
  if (ws !== undefined) headers['X-Workspace-Id'] = String(ws);
  const response = await callApi(path, { method, headers, body }, as);
  return { status: response.status, body: (await response.json()) as Json };
}

// Sends a JSON body and checks the status and the whole error payload.
export async function expectError(
  as: string, method: string, path: string, input: unknown, status: number, error: string, ws?: number,
): Promise<void> {
  const response = await sendJson(as, method, path, input, ws);
  expect({ status: response.status, body: response.body }, `${method} ${path} ${JSON.stringify(input)?.slice(0, 80)}`)
    .toEqual({ status, body: { error } });
}

export async function expectRawError(as: string, method: string, path: string, raw: string, status: number, error: string, ws?: number): Promise<void> {
  const response = await sendRaw(as, method, path, raw, ws);
  expect({ status: response.status, body: response.body }, `${method} ${path} ${raw}`).toEqual({ status, body: { error } });
}

// Every non-object body gives 400 with the generic sentence.
export async function expectNotAnObjectRefused(as: string, method: string, path: string, ws?: number): Promise<void> {
  for (const raw of NOT_AN_OBJECT) await expectRawError(as, method, path, raw, 400, INVALID, ws);
}

export async function insertMany(sql: string, rows: (string | number | null)[][]): Promise<void> {
  const statement = env.DB.prepare(sql);
  await env.DB.batch(rows.map((row) => statement.bind(...row)));
}

export const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

// Bytes that start with the given signature (PNG by default), padded to `size`.
export function imageBytes(size = 20, signature = PNG_SIGNATURE): Uint8Array {
  const bytes = new Uint8Array(size).fill(7);
  bytes.set(signature.slice(0, size));
  return bytes;
}

type UploadOptions = { ws?: string | number; name?: string; type?: string; purpose?: string | string[] | null };

// POST /api/uploads with one `file` part (or the parts given) as multipart/form-data.
export async function uploadImage(as: string, bytes: Uint8Array, options: UploadOptions = {}): Promise<{ status: number; body: Json }> {
  const form = new FormData();
  const purposes = options.purpose === undefined ? ['comment'] : options.purpose === null ? [] : [options.purpose].flat();
  for (const purpose of purposes) form.append('purpose', purpose);
  form.append('file', new File([bytes as BlobPart], options.name ?? 'a.png', { type: options.type ?? 'image/png' }));
  const headers: Record<string, string> = options.ws === undefined ? {} : { 'X-Workspace-Id': String(options.ws) };
  const response = await callApi('/api/uploads', { method: 'POST', body: form, headers }, as);
  return { status: response.status, body: (await response.json()) as Json };
}
