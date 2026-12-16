import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { clearSessionCookie, readSessionToken, setSessionCookie } from '../../lib/timesheet-session-cookie';
import type { AppEnv } from '../../timesheet-types';

function makeApp() {
  const app = new Hono<AppEnv>();
  app.post('/set', (c) => {
    setSessionCookie(c, 'tok-123');
    return c.json({ ok: true });
  });
  app.get('/read', (c) => c.json({ token: readSessionToken(c) }));
  app.post('/clear', (c) => {
    clearSessionCookie(c);
    return c.json({ ok: true });
  });
  return app;
}

describe('session-cookie', () => {
  it('sets HttpOnly SameSite=Lax cookie without Secure on http and with Secure on https', async () => {
    const app = makeApp();
    const httpRes = await app.request('http://localhost/set', { method: 'POST' });
    const httpCookie = httpRes.headers.get('set-cookie') ?? '';
    expect(httpCookie).toContain('session=tok-123');
    expect(httpCookie).toContain('HttpOnly');
    expect(httpCookie).toContain('SameSite=Lax');
    expect(httpCookie).toContain('Path=/');
    expect(httpCookie).toContain('Max-Age=604800');
    expect(httpCookie).not.toContain('Secure');

    const httpsRes = await app.request('https://example.com/set', { method: 'POST' });
    const httpsCookie = httpsRes.headers.get('set-cookie') ?? '';
    expect(httpsCookie).toContain('session=tok-123');
    expect(httpsCookie).toContain('Secure');
  });

  it('reads session cookie when present and returns null when missing', async () => {
    const app = makeApp();
    const empty = await app.request('http://localhost/read');
    expect(await empty.json()).toEqual({ token: null });

    const withCookie = await app.request('http://localhost/read', {
      headers: { cookie: 'other=1; session=abc-xyz' },
    });
    expect(await withCookie.json()).toEqual({ token: 'abc-xyz' });
  });

  it('clears the session cookie on http and https', async () => {
    const app = makeApp();
    const httpRes = await app.request('http://localhost/clear', { method: 'POST' });
    const httpCookie = httpRes.headers.get('set-cookie') ?? '';
    expect(httpCookie).toContain('session=;');
    expect(httpCookie).toContain('Max-Age=0');
    expect(httpCookie).not.toContain('Secure');

    const httpsRes = await app.request('https://example.com/clear', { method: 'POST' });
    expect(httpsRes.headers.get('set-cookie') ?? '').toContain('Secure');
  });
});
