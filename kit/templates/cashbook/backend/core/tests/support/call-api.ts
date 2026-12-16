import { callApi } from './auth-helpers';
import { jsonBody, request } from './helpers';

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- test JSON helper
export type Json = any;

export async function api(as: string, method: string, path: string): Promise<{ status: number; body: Json; headers: Headers }> {
  const res = as === 'anon'
    ? await request(path, { method })
    : await callApi(path, { method }, as);
  const text = await res.text();
  let body: Json = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = text;
  }
  return { status: res.status, body, headers: res.headers };
}

export async function sendJson(as: string, method: string, path: string, data: unknown): Promise<{ status: number; body: Json }> {
  const init = jsonBody(method, data);
  const res = as === 'anon'
    ? await request(path, init)
    : await callApi(path, init, as);
  const text = await res.text();
  let body: Json = {};
  try {
    body = text ? JSON.parse(text) : {};
  } catch {
    body = text;
  }
  return { status: res.status, body };
}

// Same as api(): the name the route-coverage check (tooling/check-specs.mjs) reads as a call.
export const send = api;
