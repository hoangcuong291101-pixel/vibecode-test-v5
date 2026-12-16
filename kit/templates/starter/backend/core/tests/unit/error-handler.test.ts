import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { describe, expect, it, vi } from 'vitest';
import { BusinessError } from '../../errors';
import { INVALID_DATA } from '../../helpers/input';
import { errorHandler, notFoundHandler } from '../../middleware/error-handler.middleware';
import type { AppEnv } from '../../types';

function createTestApp() {
  const app = new Hono<AppEnv>();
  app.notFound(notFoundHandler);
  app.onError(errorHandler);
  app.get('/business', () => {
    throw new BusinessError(404, 'Không tìm thấy việc này.');
  });
  app.get('/business-code', () => {
    throw new BusinessError(403, 'Chưa có nhóm làm việc.', 'no-workspace');
  });
  app.get('/syntax', () => {
    throw new SyntaxError('Unexpected token');
  });
  app.get('/http-400', () => {
    throw new HTTPException(400, { message: 'Malformed JSON' });
  });
  app.get('/http-500', () => {
    throw new HTTPException(500, { message: 'Internal' });
  });
  app.get('/unexpected', () => {
    throw new Error('boom');
  });
  return app;
}

describe('errorHandler and notFoundHandler', () => {
  it('returns Vietnamese 404 JSON for unknown routes', async () => {
    const app = createTestApp();
    const res = await app.request('/unknown-path');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Không tìm thấy đường dẫn này.' });
  });

  it('formats BusinessError without and with code', async () => {
    const app = createTestApp();

    const r1 = await app.request('/business');
    expect(r1.status).toBe(404);
    expect(await r1.json()).toEqual({ error: 'Không tìm thấy việc này.' });

    const r2 = await app.request('/business-code');
    expect(r2.status).toBe(403);
    expect(await r2.json()).toEqual({ error: 'Chưa có nhóm làm việc.', code: 'no-workspace' });
  });

  it('returns 400 INVALID_DATA on SyntaxError and HTTPException(400)', async () => {
    const app = createTestApp();

    const r1 = await app.request('/syntax');
    expect(r1.status).toBe(400);
    expect(await r1.json()).toEqual({ error: INVALID_DATA });

    const r2 = await app.request('/http-400');
    expect(r2.status).toBe(400);
    expect(await r2.json()).toEqual({ error: INVALID_DATA });
  });

  it('logs and returns 500 generic message on unexpected errors or non-400 HTTPException', async () => {
    const app = createTestApp();
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const r1 = await app.request('/unexpected');
      expect(r1.status).toBe(500);
      expect(await r1.json()).toEqual({ error: 'Có lỗi xảy ra, vui lòng thử lại.' });

      const r2 = await app.request('/http-500');
      expect(r2.status).toBe(500);
      expect(await r2.json()).toEqual({ error: 'Có lỗi xảy ra, vui lòng thử lại.' });

      expect(spy).toHaveBeenCalledTimes(2);
    } finally {
      spy.mockRestore();
    }
  });
});
