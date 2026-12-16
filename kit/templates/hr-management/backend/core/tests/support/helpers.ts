import { exports } from 'cloudflare:workers';

// Test helpers shared by every backend test.
// With sign-in (shared/auth) also use callApi from ./auth-helpers.
export function request(path: string, init: RequestInit = {}, cookie?: string): Promise<Response> {
  const headers = new Headers(init.headers);
  if (cookie) headers.set('cookie', cookie);
  return exports.default.fetch(new Request('http://x' + path, { ...init, headers }));
}

// Sends the request exactly as given (no cookie added): for public routes and the auth tests themselves.
export function callApiAnonymous(path: string, init: RequestInit = {}): Promise<Response> {
  return request(path, init);
}

// Builds a JSON request body: callApi('/api/todos', jsonBody('POST', { title: 'A' })).
export function jsonBody(method: string, body: unknown): RequestInit {
  return { method, headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) };
}
