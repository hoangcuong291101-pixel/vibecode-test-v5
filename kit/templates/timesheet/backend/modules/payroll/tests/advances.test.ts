import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import worker from "../../../core/app";
import { sendJson, resetDb } from "../../../core/tests/support/timesheet-helpers";
import { NO_ACCESS } from "../../staff-auth/index";
import { ADVANCE_MESSAGES, overLimit } from "../advances.schema";
import { money } from '../../../core/pure/timesheet/format';
import { INVALID_DATA } from '../../../core/pure/timesheet/fields';

// Seed: advance 1 = Lan (employee 3) 500.000 đ approved 05/12; advance 2 = Huy (employee 6) 1.000.000 đ pending 08/12.
type Row = { id: number; employeeId: number; fullName: string; amount: number; reason: string; date: string; status: string; note: string; period: string; periodLabel: string };
type Limit = { key: string; earned: number; max: number; left: number; countLeft: number };
type View = { items: Row[]; settings: { enabled: boolean; percent: number; perPeriod: number }; period: { key: string; label: string; start: string; end: string };
  limit: Limit | null; upto: string; active: boolean };
type Line = { employee: number; items: { key: string; name: string; amount: number }[] };
const notices = async () => (await env.DB.prepare('SELECT employee_id, kind, message, link FROM notifications WHERE id > 8 ORDER BY id').all()).results;
const status = async (id: number) => await env.DB.prepare('SELECT status, note FROM advances WHERE id = ?').bind(id).first();
const ask = (user: string, body: unknown, now?: string) => sendJson<{ item: Row }>(user, 'POST', '/advances', body, now);
const approve = (id: number, user = 'demo', now?: string) => sendJson<{ item: Row }>(user, 'POST', `/advances/${id}/approve`, undefined, now);
const reject = (id: number, body: unknown, user = 'demo') => sendJson<{ item: Row }>(user, 'POST', `/advances/${id}/reject`, body);
const setAdvance = (path: string, value: string) =>
  env.DB.prepare(`UPDATE settings SET value = json_set(value, '$.${path}', json(?)) WHERE group_key = 'advance'`).bind(value).run();
const addPending = (id: number, employee: number, date: string, amount = 100000) =>
  env.DB.prepare("INSERT INTO advances (id, employee_id, amount, reason, created_date, status) VALUES (?, ?, ?, 'Thử', ?, 'pending')").bind(id, employee, amount, date).run();
async function runCron(now: string) {
  const waits: Promise<unknown>[] = [];
  await worker.scheduled({} as ScheduledController, { ...env, APP_NOW: now } as never, { waitUntil: (p: Promise<unknown>) => waits.push(p), passThroughOnException() {} } as never);
  await Promise.all(waits);
}
beforeEach(resetDb);

describe('reading advances (O8)', () => {
  it('R4 gives the admin every request (latest first), the settings and the current period', async () => {
    const { status: code, body } = await sendJson<View>('demo', 'GET', '/advances');
    expect(code).toBe(200);
    expect(body.items.map(row => row.id)).toEqual([2, 1]);
    expect(body.items[0]).toMatchObject({ employeeId: 6, fullName: 'Đỗ Quang Huy', amount: 1000000, reason: 'Sửa xe', date: '2026-12-08', status: 'pending',
      period: '2026-12', periodLabel: 'Tháng 12/2026' });
    expect(body.settings).toEqual({ enabled: true, percent: 50, perPeriod: 2 });
    expect(body.period).toEqual({ key: '2026-12', label: 'Tháng 12/2026', start: '2026-12-01', end: '2026-12-31' });
    expect(body.limit).toBeNull();
  });
  it('gives an employee only their own requests and their limit, counted up to yesterday', async () => {
    const { body } = await sendJson<View>('lan', 'GET', '/advances');
    expect(body.items.map(row => row.id)).toEqual([1]);
    expect(body.upto).toBe('2026-12-08');
    expect(body.active).toBe(true);
    const limit = body.limit!;
    expect(limit.key).toBe('2026-12');
    expect(limit.max).toBe(Math.floor(limit.earned / 2 / 1000) * 1000);
    expect(limit.left).toBe(Math.max(0, limit.max - 500000));
    expect(limit.countLeft).toBe(1);
  });
  it('needs a session', async () => {
    expect((await sendJson(null, 'GET', '/advances')).status).toBe(401);
  });
});

describe('asking for an advance', () => {
  it('R5 creates a pending request within the limit and tells the admin', async () => {
    const before = (await sendJson<View>('minh', 'GET', '/advances')).body.limit!;
    expect(before.left).toBeGreaterThan(200000);
    const { status: code, body } = await ask('minh', { amount: 200000, reason: '  Tiền nhà ' });
    expect(code).toBe(201);
    expect(body.item).toMatchObject({ employeeId: 2, amount: 200000, reason: 'Tiền nhà', date: '2026-12-09', status: 'pending', period: '2026-12' });
    expect(await notices()).toEqual([{ employee_id: null, kind: 'advance', message: 'Trần Văn Minh xin ứng 200.000 đ.', link: '#/advances' }]);
    const after = (await sendJson<View>('minh', 'GET', '/advances')).body.limit!;
    expect(after).toMatchObject({ left: before.left - 200000, countLeft: 1 });
  });
  it('accepts exactly the limit and refuses 1.000 đ more', async () => {
    const { left } = (await sendJson<View>('minh', 'GET', '/advances')).body.limit!;
    expect(await ask('minh', { amount: left + 1000, reason: 'A' })).toMatchObject({ status: 400, body: { error: overLimit(money(left)) } });
    expect((await ask('minh', { amount: left, reason: 'A' })).status).toBe(201);
    expect((await sendJson<View>('minh', 'GET', '/advances')).body.limit!.left).toBe(0);
  });
  it('counts pending and approved requests, not rejected or cancelled ones, and stops at the number per period', async () => {
    expect((await ask('minh', { amount: 1000, reason: 'A' })).status).toBe(201);
    expect((await ask('minh', { amount: 1000, reason: 'B' })).status).toBe(201);
    expect(await ask('minh', { amount: 1000, reason: 'C' })).toMatchObject({ status: 409, body: { error: ADVANCE_MESSAGES.noCount } });
    await env.DB.prepare("UPDATE advances SET status = 'rejected' WHERE employee_id = 2 AND reason = 'A'").run();
    expect((await ask('minh', { amount: 1000, reason: 'C' })).status).toBe(201);
  });
  it('starts a fresh count in the next period', async () => {
    await setAdvance('perPeriod', '1');
    expect((await ask('lan', { amount: 1000, reason: 'A' })).body.error).toBe(ADVANCE_MESSAGES.noCount);
    const jan = await sendJson<View>('lan', 'GET', '/advances', undefined, '2027-01-05T09:00');
    expect(jan.body.limit).toMatchObject({ key: '2027-01', countLeft: 1 });
  });
  it('has nothing to give on the first day of a period (no pay earned yet)', async () => {
    const { body } = await sendJson<View>('minh', 'GET', '/advances', undefined, '2027-01-01T09:00');
    expect(body.limit).toMatchObject({ earned: 0, max: 0, left: 0 });
    expect((await ask('minh', { amount: 1000, reason: 'A' }, '2027-01-01T09:00')).body.error).toBe('Vượt hạn mức, tối đa 0 đ.');
  });
  it('counts paid leave (not unpaid leave) in earned pay for a monthly salaried employee', async () => {
    // At 2026-12-11 (upto 2026-12-10), minh has no entry on 2026-12-10; adding paid vs unpaid leave changes earned.
    const baseEarned = (await sendJson<View>('minh', 'GET', '/advances', undefined, '2026-12-11T09:00')).body.limit!.earned;
    await env.DB.prepare("INSERT INTO leave_requests (id, employee_id, start_date, end_date, reason, created_date, status) VALUES (9, 2, '2026-12-10', '2026-12-10', 'X', '2026-12-09', 'paid')").run();
    const withPaid = (await sendJson<View>('minh', 'GET', '/advances', undefined, '2026-12-11T09:00')).body.limit!.earned;
    expect(withPaid).toBeGreaterThan(baseEarned);

    await env.DB.prepare("UPDATE leave_requests SET status = 'unpaid' WHERE id = 9").run();
    const withUnpaid = (await sendJson<View>('minh', 'GET', '/advances', undefined, '2026-12-11T09:00')).body.limit!.earned;
    expect(withUnpaid).toBe(baseEarned);
  });
  it.each([
    [{ reason: 'A' }, 'Vui lòng nhập số tiền.'],
    [{ amount: 0, reason: 'A' }, 'Số tiền phải lớn hơn 0.'],
    [{ amount: -5000, reason: 'A' }, 'Số tiền phải lớn hơn 0.'],
    [{ amount: 1000.5, reason: 'A' }, 'Số tiền không hợp lệ.'],
    [{ amount: '1000', reason: 'A' }, 'Số tiền không hợp lệ.'],
    [{ amount: 1000, reason: '   ' }, 'Vui lòng nhập lý do.'],
    [{ amount: 1000 }, 'Vui lòng nhập lý do.'],
    [{ amount: 1000, reason: 'x'.repeat(501) }, 'Lý do tối đa 500 ký tự.'],
  ])('rejects bad input %#', async (body, message) => {
    expect(await ask('minh', body)).toMatchObject({ status: 400, body: { error: message } });
  });
  it('accepts a reason of exactly 500 characters', async () => {
    expect((await ask('minh', { amount: 1000, reason: 'x'.repeat(500) })).status).toBe(201);
  });
  it('rejects a body that is not an object', async () => {
    expect((await ask('minh', [1])).body.error).toBe(INVALID_DATA);
  });
  // An inactive person cannot sign in at all (auth), so only the shop switch is reachable here.
  it('is refused when the shop turned advances off; the admin can still decide old requests', async () => {
    await setAdvance('enabled', 'false');
    expect(await ask('minh', { amount: 1000, reason: 'A' })).toMatchObject({ status: 409, body: { error: ADVANCE_MESSAGES.off } });
    expect((await sendJson<View>('minh', 'GET', '/advances')).body.settings.enabled).toBe(false);
    expect((await approve(2)).status).toBe(200);
  });
  it('sends no admin notice when advance notices are off', async () => {
    await env.DB.prepare("UPDATE settings SET value = json_set(value, '$.advance', json('false')) WHERE group_key = 'notify'").run();
    expect((await ask('minh', { amount: 1000, reason: 'A' })).status).toBe(201);
    expect(await notices()).toEqual([]);
  });
  it('is for employees only', async () => {
    expect(await ask('demo', { amount: 1000, reason: 'A' })).toMatchObject({ status: 403, body: { error: NO_ACCESS } });
  });
});

describe('cancelling', () => {
  it('R6 cancels own pending request and frees the limit', async () => {
    const { status: code, body } = await sendJson<{ item: Row }>('huy', 'POST', '/advances/2/cancel');
    expect(code).toBe(200);
    expect(body.item.status).toBe('cancelled');
    expect(await status(2)).toMatchObject({ status: 'cancelled' });
    expect((await sendJson<View>('huy', 'GET', '/advances')).body.limit!.countLeft).toBe(2);
  });
  it('answers 404 for someone else’s or an unknown request, 409 once decided, 403 for the admin', async () => {
    expect((await sendJson('minh', 'POST', '/advances/2/cancel')).status).toBe(404);
    expect((await sendJson('minh', 'POST', '/advances/999/cancel')).status).toBe(404);
    expect((await sendJson('minh', 'POST', '/advances/abc/cancel')).status).toBe(404);
    expect(await sendJson('lan', 'POST', '/advances/1/cancel')).toMatchObject({ status: 409, body: { error: ADVANCE_MESSAGES.notPending } });
    expect((await sendJson('demo', 'POST', '/advances/2/cancel')).status).toBe(403);
  });
});

describe('approving and rejecting (admin)', () => {
  it('R7 approves, tells the employee even when advance notices are off', async () => {
    await env.DB.prepare("UPDATE settings SET value = json_set(value, '$.advance', json('false')) WHERE group_key = 'notify'").run();
    const { status: code, body } = await approve(2);
    expect(code).toBe(200);
    expect(body.item.status).toBe('approved');
    expect(await notices()).toEqual([{ employee_id: 6, kind: 'advance', message: 'Đơn ứng 1.000.000 đ đã được duyệt.', link: '#/advances' }]);
  });
  it('rejects only with a reason of at most 200 characters', async () => {
    expect(await reject(2, { note: ' ' })).toMatchObject({ status: 400, body: { error: 'Vui lòng nhập lý do từ chối.' } });
    expect(await reject(2, {})).toMatchObject({ status: 400, body: { error: 'Vui lòng nhập lý do từ chối.' } });
    expect(await reject(2, { note: 'x'.repeat(201) })).toMatchObject({ status: 400, body: { error: 'Tối đa 200 ký tự.' } });
    const { body } = await reject(2, { note: ' Quá hạn mức ' });
    expect(body.item).toMatchObject({ status: 'rejected', note: 'Quá hạn mức' });
    expect(await status(2)).toEqual({ status: 'rejected', note: 'Quá hạn mức' });
    expect(await notices()).toEqual([{ employee_id: 6, kind: 'advance', message: 'Đơn ứng 1.000.000 đ bị từ chối: Quá hạn mức', link: '#/advances' }]);
  });
  it('approves while the period still collects attendance, refuses once attendance is closed (payroll computed)', async () => {
    await addPending(9, 5, '2026-11-25');
    expect((await approve(9, 'demo', '2026-12-02T09:00')).status).toBe(200);
    await addPending(10, 5, '2026-11-26');
    expect(await approve(10)).toMatchObject({ status: 409, body: { error: ADVANCE_MESSAGES.locked } });
    expect((await reject(10, { note: 'Kỳ đã chốt' })).status).toBe(200);
  });
  it('answers 404 for an unknown id, 409 when no longer pending, 403 for an employee', async () => {
    expect((await approve(999)).status).toBe(404);
    expect((await approve(1))).toMatchObject({ status: 409, body: { error: ADVANCE_MESSAGES.notPending } });
    expect((await reject(1, { note: 'A' })).status).toBe(409);
    expect((await approve(2, 'huy')).status).toBe(403);
    expect((await reject(2, { note: 'A' }, 'huy')).status).toBe(403);
  });
  it('an approved advance becomes the "Tạm ứng" deduction in the payslip of its period', async () => {
    await approve(2);
    await runCron('2027-01-03T00:05');
    const { body } = await sendJson<{ lines: Line[] }>('demo', 'GET', '/records/2026-12/payroll', undefined, '2027-01-04T09:00');
    const huy = body.lines.find(row => row.employee === 6)!;
    expect(huy.items.filter(item => item.name === 'Tạm ứng').map(item => item.amount)).toEqual([-1000000]);
    const lan = body.lines.find(row => row.employee === 3)!;
    expect(lan.items.filter(item => item.name === 'Tạm ứng').map(item => item.amount)).toEqual([-500000]);
  });
  it('shows the pending count in the admin badges', async () => {
    expect((await sendJson<{ advances: number }>('demo', 'GET', '/admin/badges')).body.advances).toBe(1);
    await approve(2);
    expect((await sendJson<{ advances: number }>('demo', 'GET', '/admin/badges')).body.advances).toBe(0);
  });
});
