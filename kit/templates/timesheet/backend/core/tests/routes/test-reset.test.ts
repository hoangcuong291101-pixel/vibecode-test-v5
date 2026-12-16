import { env } from 'cloudflare:workers';
import { Hono } from 'hono';
import { describe, expect, it } from 'vitest';
import { BusinessError } from '../../errors';
import { testRoutes } from '../../test.route';
import type { AppEnv } from '../../timesheet-types';
import { callApiAnonymous } from '../support/timesheet-helpers';

describe('POST /api/test/reset', () => {
  it('resets the database and returns 200 when TEST_MODE=1', async () => {
    await env.DB.prepare("UPDATE settings SET value = '{\"paidDays\":99}' WHERE group_key = 'leave'").run();
    const res = await callApiAnonymous('/api/test/reset', { method: 'POST' });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    const row = await env.DB.prepare("SELECT value FROM settings WHERE group_key = 'leave'").first<{ value: string }>();
    expect(JSON.parse(row!.value)).toEqual({ paidDays: 12 });
  });

  it('returns 404 when TEST_MODE is not 1', async () => {
    const app = new Hono<AppEnv>();
    app.route('/', testRoutes);
    app.onError((err, c) => (err instanceof BusinessError ? c.json({ error: err.message }, err.status) : c.json({}, 500)));

    for (const mode of ['0', '', undefined]) {
      const res = await app.request('/reset', { method: 'POST' }, { ...env, TEST_MODE: mode });
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: 'Không tìm thấy đường dẫn này.' });
    }
  });
});
