import { describe, expect, it } from 'vitest';
import { sendJson } from '../../../core/tests/support/timesheet-helpers';

// Every write route of this module refuses a request without a session.
describe('leave routes need a session', () => {
  it('refuses asking and reviewing without a session', async () => {
    expect((await sendJson(null, 'POST', '/leave', {})).status).toBe(401);
    expect((await sendJson(null, 'POST', '/leave/1/review', {})).status).toBe(401);
  });
});
