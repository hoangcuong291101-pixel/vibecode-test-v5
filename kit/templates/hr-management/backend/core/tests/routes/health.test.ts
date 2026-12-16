import { describe, it, expect } from 'vitest';
import { callApiAnonymous } from '../support/helpers';

describe('health check', () => {
  it('GET /api/health answers 200 with { ok: true }', async () => {
    const response = await callApiAnonymous('/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ ok: true });
  });

});
