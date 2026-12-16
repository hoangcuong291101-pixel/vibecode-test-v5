import { env, exports } from 'cloudflare:workers';
import seed from '../../../db/seed.sql';
import { seedStatements } from '../../test.route';

// Test helpers shared by every backend test. "Today" is 2026-12-09 08:15 (vitest.config.ts); pass `now`
// to run one request at another shop time.
export function request(path: string, init: RequestInit = {}, cookie?: string, now?: string): Promise<Response> {
  const headers = new Headers(init.headers);
  if (cookie) headers.set('cookie', cookie);
  if (now) headers.set('x-test-now', now);
  return exports.default.fetch(new Request('http://x' + path, { ...init, headers }));
}

export function callApiAnonymous(path: string, init: RequestInit = {}): Promise<Response> {
  return request(path, init);
}

export function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}

export async function resetDb(): Promise<void> {
  await env.DB.exec(seedStatements(seed));
}

const cookies = new Map<string, string>();

export async function signIn(username = 'demo'): Promise<string> {
  const cached = cookies.get(username);
  if (cached && (await request('/api/auth/me', {}, cached)).status === 200) return cached;
  const response = await request('/api/auth/sign-in', jsonBody('POST', { username, password: 'demo123' }));
  if (response.status !== 200) throw new Error('sign-in failed for ' + username);
  const cookie = response.headers.get('set-cookie')!.split(';')[0];
  cookies.set(username, cookie);
  return cookie;
}

export async function sendJson<T = unknown>(user: string | null, method: string, path: string, body?: unknown, now?: string) {
  const cookie = user ? await signIn(user) : undefined;
  const init: RequestInit = body === undefined ? { method } : jsonBody(method, body);
  const response = await request('/api' + path, init, cookie, now);
  const data = (await response.json().catch(() => ({}))) as T & { error?: string };
  return { status: response.status, body: data };
}
