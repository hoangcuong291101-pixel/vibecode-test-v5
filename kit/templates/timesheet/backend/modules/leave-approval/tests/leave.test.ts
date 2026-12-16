import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { sendJson, resetDb } from "../../../core/tests/support/timesheet-helpers";
import { NO_ACCESS } from "../../staff-auth/index";
import { LEAVE_MESSAGES } from "../leave.schema";
import { INVALID_DATA } from '../../../core/pure/timesheet/fields';

type Row = { id: number; employeeId: number; fullName: string; start: string; end: string; status: string; note: string; days: number; created: string };
type View = { items: Row[]; paidDays: number; left: number; pending: number; used: number; leftByEmployee: Record<string, number> };
const notices = async () => (await env.DB.prepare('SELECT employee_id, kind, message FROM notifications WHERE id > 8 ORDER BY id').all()).results;
const status = async (id: number) => (await env.DB.prepare('SELECT status, note FROM leave_requests WHERE id = ?').bind(id).first());
const addPending = (employee: number, start: string, end: string) =>
  env.DB.prepare("INSERT INTO leave_requests (id, employee_id, start_date, end_date, reason, created_date, status) VALUES (9, ?, ?, ?, 'Thử', '2026-12-01', 'pending')").bind(employee, start, end).run();
const ask = (user: string, body: unknown) => sendJson<{ item: Row }>(user, 'POST', '/leave', body);
const review = (id: number, body: unknown, user = 'demo') => sendJson<{ item: Row }>(user, 'POST', `/leave/${id}/review`, body);
beforeEach(resetDb);

describe('reading requests (O6)', () => {
  it('R1 gives the admin every request, newest first, with days and what each person has left', async () => {
    const { status: code, body } = await sendJson<View>('demo', 'GET', '/leave');
    expect(code).toBe(200);
    expect(body.items.map(row => row.id)).toEqual([3, 4, 2, 1, 5]);
    expect(body.items[0]).toMatchObject({ fullName: 'Phạm Thu Hà', start: '2026-12-17', end: '2026-12-18', days: 2, status: 'pending' });
    expect(body.paidDays).toBe(12);
    expect(body.leftByEmployee).toMatchObject({ 5: 11, 2: 11, 3: 12 });
  });
  it('gives an employee only their own requests and totals', async () => {
    const { body } = await sendJson<View>('thuha', 'GET', '/leave');
    expect(body.items.map(row => row.id)).toEqual([3, 1]);
    expect(body).toMatchObject({ left: 11, pending: 1, used: 1, leftByEmployee: {} });
  });
  it('needs a session', async () => {
    expect((await sendJson(null, 'GET', '/leave')).status).toBe(401);
  });
});

describe('asking for leave', () => {
  it('R2 creates a pending request and tells the admin', async () => {
    const { status: code, body } = await ask('minh', { start: '2026-12-14', end: '2026-12-15', reason: '  Khám răng ' });
    expect(code).toBe(201);
    expect(body.item).toMatchObject({ employeeId: 2, start: '2026-12-14', end: '2026-12-15', status: 'pending', days: 2, created: '2026-12-09' });
    expect(await notices()).toEqual([{ employee_id: null, kind: 'leave', message: 'Trần Văn Minh xin nghỉ 14/12 – 15/12.' }]);
    expect((await sendJson<View>('minh', 'GET', '/leave')).body.pending).toBe(1);
  });
  it('counts only days with work (a weekend in the range is not a leave day)', async () => {
    const { body } = await ask('minh', { start: '2026-12-11', end: '2026-12-14', reason: 'Về quê' });
    expect(body.error).toBe(LEAVE_MESSAGES.overlap);
    const next = await ask('minh', { start: '2026-12-12', end: '2026-12-15', reason: 'Về quê' });
    expect(next.body.item.days).toBe(2);
  });
  it('handles a cross-year leave request and deducts paid days from the start year', async () => {
    // 2026-12-28..2026-12-31 (4 weekdays) + 2027-01-01 (holiday) + 2027-01-02..03 (weekend) + 2027-01-04 (Mon) = 5 workdays.
    const created = await ask('minh', { start: '2026-12-28', end: '2027-01-04', reason: 'Nghỉ Tết dương lịch' });
    expect(created.status).toBe(201);
    expect(created.body.item.days).toBe(5);
    expect((await review(created.body.item.id, { decision: 'paid', note: '' })).status).toBe(200);
    // 2026 had 11 left (1 used in Nov), so 11 - 5 = 6 left in 2026.
    expect((await sendJson<View>('minh', 'GET', '/leave')).body.left).toBe(6);
    // In 2027, the request started in 2026 so 2027 still has all 12 paid days left.
    expect((await sendJson<View>('minh', 'GET', '/leave', undefined, '2027-01-05T09:00')).body.left).toBe(12);
  });
  it('sends no admin notice when leave notices are off', async () => {
    await env.DB.prepare("UPDATE settings SET value = json_set(value, '$.leave', json('false')) WHERE group_key = 'notify'").run();
    expect((await ask('minh', { start: '2026-12-14', end: '2026-12-14', reason: 'Việc riêng' })).status).toBe(201);
    expect(await notices()).toEqual([]);
  });
  it.each([
    [{ start: '2026-12-08', end: '2026-12-08', reason: 'A' }, LEAVE_MESSAGES.start],
    [{ start: '2026-12-15', end: '2026-12-14', reason: 'A' }, LEAVE_MESSAGES.end],
    [{ start: '2026-12-10', end: '2027-01-09', reason: 'A' }, LEAVE_MESSAGES.end],
    [{ start: '2026-12-14', end: '2026-12-14', reason: '   ' }, 'Vui lòng nhập lý do nghỉ.'],
    [{ start: '2026-12-14', end: '2026-12-14', reason: 'x'.repeat(501) }, 'Lý do tối đa 500 ký tự.'],
    [{ start: '14/12/2026', end: '2026-12-14', reason: 'A' }, LEAVE_MESSAGES.start],
    [{ start: '2026-12-14', end: '2026-12-14' }, 'Vui lòng nhập lý do nghỉ.'],
  ])('rejects bad input %#', async (body, message) => {
    const result = await ask('minh', body);
    expect(result.status).toBe(400);
    expect(result.body.error).toBe(message);
  });
  it('accepts today and exactly 30 days', async () => {
    const result = await ask('lan', { start: '2026-12-09', end: '2027-01-07', reason: 'Nghỉ dài' });
    expect(result.body.error).toBeUndefined();
    expect(result.status).toBe(201);
  });
  it('rejects a body that is not an object', async () => {
    expect((await ask('minh', [1])).body.error).toBe(INVALID_DATA);
  });
  it('rejects an overlap with a pending or approved request, but not with a rejected or cancelled one', async () => {
    expect((await ask('thuha', { start: '2026-12-18', end: '2026-12-21', reason: 'A' })).status).toBe(409);
    await env.DB.prepare("UPDATE leave_requests SET status = 'rejected' WHERE id = 3").run();
    expect((await ask('thuha', { start: '2026-12-18', end: '2026-12-21', reason: 'A' })).status).toBe(201);
  });
  it('rejects days without work', async () => {
    const result = await ask('minh', { start: '2026-12-12', end: '2026-12-13', reason: 'A' });
    expect(result).toMatchObject({ status: 400, body: { error: LEAVE_MESSAGES.noWork } });
    expect((await ask('minh', { start: '2026-12-24', end: '2026-12-24', reason: 'A' })).body.error).toBe(LEAVE_MESSAGES.noWork);
  });
  it('is for employees only', async () => {
    expect((await ask('demo', { start: '2026-12-14', end: '2026-12-14', reason: 'A' }))).toMatchObject({ status: 403, body: { error: NO_ACCESS } });
  });
});

describe('cancelling', () => {
  it('R3 cancels own pending request', async () => {
    const { status: code, body } = await sendJson<{ item: Row }>('thuha', 'POST', '/leave/3/cancel');
    expect(code).toBe(200);
    expect(body.item.status).toBe('cancelled');
    expect(await status(3)).toMatchObject({ status: 'cancelled' });
  });
  it('answers 404 for someone else’s or an unknown request, 409 once decided, 403 for the admin', async () => {
    expect((await sendJson('minh', 'POST', '/leave/3/cancel')).status).toBe(404);
    expect((await sendJson('minh', 'POST', '/leave/999/cancel')).status).toBe(404);
    expect((await sendJson('minh', 'POST', '/leave/abc/cancel')).status).toBe(404);
    expect((await sendJson('minh', 'POST', '/leave/2/cancel'))).toMatchObject({ status: 409, body: { error: LEAVE_MESSAGES.notPending } });
    expect((await sendJson('demo', 'POST', '/leave/3/cancel')).status).toBe(403);
  });
});

describe('reviewing (admin)', () => {
  it('R4 approves paid leave, takes the days from the yearly allowance and tells the employee', async () => {
    const { status: code, body } = await review(3, { decision: 'paid', note: '' });
    expect(code).toBe(200);
    expect(body.item).toMatchObject({ status: 'paid', days: 2 });
    expect((await sendJson<View>('thuha', 'GET', '/leave')).body.left).toBe(9);
    expect(await notices()).toEqual([{ employee_id: 5, kind: 'leave', message: 'Đơn nghỉ 17/12 – 18/12: nghỉ có lương.' }]);
  });
  it('approves unpaid leave with a note; the allowance stays', async () => {
    await review(3, { decision: 'unpaid', note: 'Còn phép nhưng cuối năm bận' });
    expect(await status(3)).toEqual({ status: 'unpaid', note: 'Còn phép nhưng cuối năm bận' });
    expect((await sendJson<View>('thuha', 'GET', '/leave')).body).toMatchObject({ left: 11, used: 3 });
  });
  it('rejects only with a reason, and the employee is told even when leave notices are off', async () => {
    await env.DB.prepare("UPDATE settings SET value = json_set(value, '$.leave', json('false')) WHERE group_key = 'notify'").run();
    expect((await review(4, { decision: 'rejected', note: ' ' })).body.error).toBe('Vui lòng nhập lý do từ chối.');
    expect((await review(4, { decision: 'rejected', note: 'Thiếu người' })).body.item.status).toBe('rejected');
    expect(await notices()).toEqual([{ employee_id: 6, kind: 'leave', message: 'Đơn nghỉ 12/12: từ chối · Thiếu người.' }]);
  });
  it.each([[{}, LEAVE_MESSAGES.decision], [{ decision: 'approved' }, LEAVE_MESSAGES.decision], [{ decision: 'unpaid', note: 'x'.repeat(201) }, 'Ghi chú tối đa 200 ký tự.']])(
    'rejects a bad decision %#', async (body, message) => {
      expect((await review(3, body))).toMatchObject({ status: 400, body: { error: message } });
    });
  it('will not pay more days than are left', async () => {
    await env.DB.prepare("UPDATE settings SET value = json_set(value, '$.paidDays', 2) WHERE group_key = 'leave'").run();
    expect((await review(3, { decision: 'paid', note: '' }))).toMatchObject({ status: 409, body: { error: 'Không đủ ngày phép có lương (còn 1 ngày).' } });
    expect((await review(3, { decision: 'unpaid', note: '' })).status).toBe(200);
  });
  it('only rejects a request in a closed period', async () => {
    await addPending(5, '2026-11-25', '2026-11-25');
    expect((await review(9, { decision: 'unpaid', note: '' }))).toMatchObject({ status: 409, body: { error: LEAVE_MESSAGES.decisionLocked } });
    expect((await review(9, { decision: 'rejected', note: 'Kỳ đã chốt' })).status).toBe(200);
  });
  it('blocks approval when the person already clocked in on those days', async () => {
    await addPending(5, '2026-12-09', '2026-12-10');
    expect((await review(9, { decision: 'paid', note: '' }))).toMatchObject({ status: 409, body: { error: LEAVE_MESSAGES.decisionClocked } });
  });
  it('answers 404 for an unknown id, 409 when no longer pending, 403 for an employee', async () => {
    expect((await review(999, { decision: 'unpaid', note: '' })).status).toBe(404);
    expect((await review(2, { decision: 'unpaid', note: '' }))).toMatchObject({ status: 409, body: { error: LEAVE_MESSAGES.notPending } });
    expect((await review(3, { decision: 'paid', note: '' }, 'thuha')).status).toBe(403);
  });
  it('takes the leave out of the schedule once approved', async () => {
    await review(3, { decision: 'paid', note: '' });
    const { body } = await sendJson<{ days: { working: number[]; off: { id: number; leave: string }[]; pending: number[] }[] }>('demo', 'GET', '/schedule?type=fixed&from=2026-12-17&to=2026-12-17');
    expect(body.days[0]).toMatchObject({ working: [2, 8], off: [{ id: 5, leave: 'paid' }], pending: [] });
  });
});
