import { describe, expect, it } from 'vitest';
import { sendJson } from '../../../core/tests/support/timesheet-helpers';

// Every route listed here refuses a request without a session.
describe('payroll routes need a session', () => {
  it('refuses advances, records, exports and settings without a session', async () => {
    expect((await sendJson(null, 'POST', '/advances', {})).status).toBe(401);
    expect((await sendJson(null, 'POST', '/advances/1/approve')).status).toBe(401);
    expect((await sendJson(null, 'POST', '/advances/1/reject', {})).status).toBe(401);
    expect((await sendJson(null, 'GET', '/records/2026-11/payroll')).status).toBe(401);
    expect((await sendJson(null, 'POST', '/records/2026-11/reports', {})).status).toBe(401);
    expect((await sendJson(null, 'GET', '/exports/attendance.csv')).status).toBe(401);
    expect((await sendJson(null, 'GET', '/exports/payroll.csv')).status).toBe(401);
    expect((await sendJson(null, 'GET', '/settings')).status).toBe(401);
  });
});
