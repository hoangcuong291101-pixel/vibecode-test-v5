import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { clearSessionCookie, readSessionToken, setSessionCookie } from '../../lib/session-cookie';
import { SESSION_LIFETIME_SECONDS } from '../../lib/session-token';
import type { AppEnv } from '../../types';

function createCookieApp() {
  const app = new Hono<AppEnv>();
  app.get('/read', (c) => c.json({ token: readSessionToken(c) }));
  app.post('/set', (c) => {
    setSessionCookie(c, 'tok-123');
    return c.json({ ok: true });
  });
  app.post('/clear', (c) => {
    clearSessionCookie(c);
    return c.json({ ok: true });
  });
  return app;
}

describe('session cookie helpers', () => {
  it('reads session cookie or returns null when absent', async () => {
    const app = createCookieApp();

    const rMissing = await app.request('http://localhost/read');
    expect(await rMissing.json()).toEqual({ token: null });

    const rPresent = await app.request('http://localhost/read', {
      headers: { Cookie: 'session=abc-xyz' },
    });
    expect(await rPresent.json()).toEqual({ token: 'abc-xyz' });
  });

  it('sets HttpOnly Lax cookie with Secure only on https', async () => {
    const app = createCookieApp();

    const httpRes = await app.request('http://localhost/set', { method: 'POST' });
    const httpCookie = httpRes.headers.get('set-cookie') ?? '';
    expect(httpCookie).toContain('session=tok-123');
    expect(httpCookie).toContain('HttpOnly');
    expect(httpCookie).toContain('SameSite=Lax');
    expect(httpCookie).toContain('Path=/');
    expect(httpCookie).toContain(`Max-Age=${SESSION_LIFETIME_SECONDS}`);
    expect(httpCookie).not.toContain('Secure');

    const httpsRes = await app.request('https://example.com/set', { method: 'POST' });
    const httpsCookie = httpsRes.headers.get('set-cookie') ?? '';
    expect(httpsCookie).toContain('session=tok-123');
    expect(httpsCookie).toContain('Secure');
  });

  it('clears session cookie with Secure matching request protocol', async () => {
    const app = createCookieApp();

    const httpRes = await app.request('http://localhost/clear', { method: 'POST' });
    const httpCookie = httpRes.headers.get('set-cookie') ?? '';
    expect(httpCookie).toContain('session=;');
    expect(httpCookie).toContain('Max-Age=0');
    expect(httpCookie).not.toContain('Secure');

    const httpsRes = await app.request('https://example.com/clear', { method: 'POST' });
    const httpsCookie = httpsRes.headers.get('set-cookie') ?? '';
    expect(httpsCookie).toContain('session=;');
    expect(httpsCookie).toContain('Max-Age=0');
    expect(httpsCookie).toContain('Secure');
  });
});
