import { describe, it, expect } from 'vitest';
import { callApiAnonymous } from '../support/timesheet-helpers';

describe('health check', () => {
  it('GET /api/health answers 200 with { ok: true }', async () => {
    const response = await callApiAnonymous('/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

  it('requires a session for non-public paths', async () => {
    const response = await callApiAnonymous('/api/does-not-exist');
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: 'Bạn cần đăng nhập.' });
  });
});
