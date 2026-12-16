import { describe, expect, it } from 'vitest';
import { sendJson } from '../../../core/tests/support/timesheet-helpers';

describe('schedule routes need a session', () => {
  it('refuses adding and removing people in a shift without a session', async () => {
    expect((await sendJson(null, 'POST', '/schedule/roster/2026-12-10/add', {})).status).toBe(401);
    expect((await sendJson(null, 'POST', '/schedule/roster/2026-12-10/remove', {})).status).toBe(401);
  });
});
