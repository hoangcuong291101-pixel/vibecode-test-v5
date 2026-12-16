import { jsonBody, request } from './helpers';

// Test helper for backend tests that need a signed-in user.
// callApi signs up the test user named by `as` (once) and sends its session cookie.
const TEST_PASSWORD = 'TestPassword123';
const cookies = new Map<string, string>();

// "session=<token>" taken from the Set-Cookie header of a sign-up / sign-in response.
function readSessionCookie(response: Response): string {
  const setCookie = response.headers.get('set-cookie') ?? '';
  return setCookie.split(';')[0];
}

async function signInTestUser(name: string): Promise<string> {
  const credentials = jsonBody('POST', { username: name, displayName: name, password: TEST_PASSWORD });
  let response = await request('/api/auth/sign-up', credentials);
  // Storage may keep the user while the cookie cache is lost (or the reverse): fall back to sign-in.
  if (response.status === 409) response = await request('/api/auth/sign-in', credentials);
  return readSessionCookie(response);
}

// Storage may be reset between tests, so a cached cookie is checked before it is reused.
async function sessionFor(name: string): Promise<string> {
  const cached = cookies.get(name);
  if (cached && (await request('/api/auth/me', {}, cached)).status === 200) return cached;
  const fresh = await signInTestUser(name);
  cookies.set(name, fresh);
  return fresh;
}

export async function callApi(path: string, init: RequestInit = {}, as = 'alice'): Promise<Response> {
  return request(path, init, await sessionFor(as));
}
