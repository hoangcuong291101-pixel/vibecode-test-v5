import { beforeEach, describe, expect, it } from 'vitest';
import { sendJson, callApiAnonymous, jsonBody, request, resetDb } from '../support/timesheet-helpers';

describe('wiring: cross-module flows (staff-accounts, auth, attendance, leave-approval, payroll, timesheet-notifications)', () => {
  beforeEach(resetDb);

  it('provisions employee account -> signs in -> clocks in late -> notifies admin -> reflects in period records', async () => {
    // 1. staff-accounts: admin creates a fixed-schedule employee with sign-in account
    const created = await sendJson<{ item: { id: number } }>('demo', 'POST', '/people', {
      fullName: 'Lê Thị Hoa',
      position: 'Thu ngân',
      phone: '0901234567',
      birthDate: '1999-05-10',
      startDate: '2026-12-01',
      status: 'active',
      scheduleType: 'fixed',
      canEditOwnShifts: false,
      payKind: 'monthly',
      payRate: 8000000,
      rateDate: '2026-12-01',
      patternDate: '2026-12-01',
      pattern: [null, null, null, null, null, null, null],
      username: 'hoa_nv',
      password: 'password123',
    });
    expect(created.status).toBe(201);

    // 2. auth: new employee signs in
    const signIn = await callApiAnonymous('/api/auth/sign-in', jsonBody('POST', { username: 'hoa_nv', password: 'password123' }));
    expect(signIn.status).toBe(200);
    const cookie = signIn.headers.get('set-cookie')!.split(';')[0];

    // 3. attendance: new employee clocks in late at 08:20 (grace = 5 min)
    const clockInRes = await fetchLike('/api/clock/in', 'POST', {}, cookie, '2026-12-09T08:20');
    expect(clockInRes.status).toBe(200);

    // 4. timesheet-notifications: admin inbox receives late clock-in notice
    const notices = await sendJson<{ items: Array<{ kind: string; message: string }> }>('demo', 'GET', '/notifications');
    expect(notices.status).toBe(200);
    expect(notices.body.items.some((n) => n.kind === 'late' && n.message.includes('Lê Thị Hoa'))).toBe(true);

    // 5. payroll/records: new employee appears in 2026-12 period
    const period = await sendJson<{ rows: Array<{ id: number }> }>('demo', 'GET', '/records/2026-12/attendance');
    expect(period.status).toBe(200);
    expect(period.body.rows.some((r) => r.id === created.body.item.id)).toBe(true);
  });

  it('approving paid leave blocks clock-in on that day and notifies employee', async () => {
    // 1. leave-approval: minh submits leave for 2026-12-10
    const reqRes = await sendJson<{ item: { id: number } }>('minh', 'POST', '/leave', {
      start: '2026-12-10',
      end: '2026-12-10',
      reason: 'Việc gia đình',
    });
    expect(reqRes.status).toBe(201);

    // 2. leave-approval: admin approves as paid leave
    const revRes = await sendJson('demo', 'POST', `/leave/${reqRes.body.item.id}/review`, {
      decision: 'paid',
      note: 'Đã duyệt',
    });
    expect(revRes.status).toBe(200);

    // 3. timesheet-notifications: minh receives approval notice
    const minhNotices = await sendJson<{ items: Array<{ kind: string; message: string }> }>('minh', 'GET', '/notifications');
    expect(minhNotices.status).toBe(200);
    expect(minhNotices.body.items.some((n) => n.kind === 'leave')).toBe(true);

    // 4. attendance: minh cannot clock in on 2026-12-10 because of approved leave
    const clockRes = await sendJson('minh', 'POST', '/clock/in', {}, '2026-12-10T08:00');
    expect(clockRes.status).toBe(409);
  });
});

async function fetchLike(path: string, method: string, body: unknown, cookie: string, now: string) {
  return request(path, jsonBody(method, body), cookie, now);
}
