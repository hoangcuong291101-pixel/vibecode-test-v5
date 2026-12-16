import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import worker from "../../../core/app";
import { sendJson, request, resetDb, signIn } from "../../../core/tests/support/timesheet-helpers";
import { RECORD_MESSAGES } from "../records.schema";
import { NO_ACCESS } from "../../staff-auth/index";

type Period = { key: string; label: string; state: string; start: string; end: string; attClose: string; payClose: string; upto: string;
  attendanceEditable: boolean; payrollReady: boolean; payrollEditable: boolean; openReports: number };
type Row = { id: number; fullName: string; workDays: number; regular: number; ot: number; lates: number; missing: number; absent: number; paidLeave: number };
type Item = { key: string; name: string; note: string; amount: number; edited?: boolean; manual?: boolean };
type Line = { employee: number; name: string; base: number; items: Item[]; net: number };
type Report = { id: number; employeeId: number; kind: string; period: string; message: string; status: string; reply: string };
const notices = async () => (await env.DB.prepare('SELECT employee_id, kind, message FROM notifications WHERE id > 8 ORDER BY id').all()).results;
const count = async (sql: string) => Number((await env.DB.prepare(sql).first<{ n: number }>())!.n);
const nov = (user = 'demo', now?: string) => sendJson<{ period: Period; lines: Line[]; reports: Report[] }>(user, 'GET', '/records/2026-11/payroll', undefined, now);
const line = async (id: number, now?: string) => (await nov('demo', now)).body.lines.find(row => row.employee === id)!;
async function runCron(now: string) {
  const waits: Promise<unknown>[] = [];
  await env.DB.prepare("INSERT OR REPLACE INTO settings (group_key, value) VALUES ('__now', ?)").bind(now).run();
  await worker.scheduled({} as ScheduledController, { ...env, APP_NOW: now } as never, { waitUntil: (p: Promise<unknown>) => waits.push(p), passThroughOnException() {} } as never);
  await Promise.all(waits);
  await env.DB.prepare("DELETE FROM settings WHERE group_key = '__now'").run();
}
beforeEach(resetDb);

describe('period list and automatic closing (O5)', () => {
  it('R8 lists up to four periods since the first data, with their state', async () => {
    const { body } = await sendJson<{ periods: Period[] }>('demo', 'GET', '/records');
    expect(body.periods.map(row => [row.key, row.state])).toEqual([['2026-12', 'running'], ['2026-11', 'review'], ['2026-10', 'locked']]);
    expect(body.periods[1]).toMatchObject({ label: 'Tháng 11/2026', start: '2026-11-01', end: '2026-11-30', attClose: '2026-12-03', payClose: '2026-12-10',
      attendanceEditable: false, payrollReady: true, payrollEditable: true, openReports: 1 });
    expect(body.periods[0]).toMatchObject({ upto: '2026-12-08', attendanceEditable: true, payrollReady: false });
  });
  it('shows an employee only periods since they started', async () => {
    await env.DB.batch([
      env.DB.prepare("INSERT INTO users (username, display_name, password_hash, password_salt, password_iterations, created_at) SELECT 'anle', 'Lê Hoài An', password_hash, password_salt, password_iterations, created_at FROM users WHERE username = 'lan'"),
      env.DB.prepare("INSERT INTO staff_roles (user_id, employee_id, role) VALUES ((SELECT max(id) FROM users), 4, 'employee')"),
    ]);
    expect((await sendJson<{ periods: Period[] }>('anle', 'GET', '/records')).body.periods.map(row => row.key)).toEqual(['2026-12']);
    expect((await sendJson<{ periods: Period[] }>('lan', 'GET', '/records')).body.periods.map(row => row.key)).toEqual(['2026-12', '2026-11', '2026-10']);
  });
  it('catches up on the first read: snapshots for closed periods, once, and no notices for old milestones', async () => {
    await sendJson('demo', 'GET', '/records');
    await sendJson('lan', 'GET', '/records');
    expect((await env.DB.prepare('SELECT period_key, attendance_closed_at IS NOT NULL AS a, payroll_closed_at IS NOT NULL AS p FROM periods ORDER BY period_key').all()).results)
      .toEqual([{ period_key: '2026-10', a: 1, p: 1 }, { period_key: '2026-11', a: 1, p: 0 }]);
    expect(await count("SELECT count(*) AS n FROM attendance_snapshots WHERE period_key = '2026-11'")).toBe(6);
    expect(await count("SELECT count(*) AS n FROM payslip_snapshots WHERE period_key = '2026-10' AND stage = 'final'")).toBeGreaterThan(0);
    expect(await count("SELECT count(*) AS n FROM payslip_snapshots WHERE period_key = '2026-11' AND stage = 'final'")).toBe(0);
    expect(await notices()).toEqual([]);
  });
  it('the nightly job closes payroll on its day, tells everyone once, and is safe to run twice', async () => {
    await sendJson('demo', 'GET', '/records');
    await runCron('2026-12-10T00:05');
    await runCron('2026-12-10T00:05');
    expect(await count("SELECT count(*) AS n FROM payslip_snapshots WHERE period_key = '2026-11' AND stage = 'final'")).toBe(6);
    const sent = await notices();
    expect(sent[0]).toEqual({ employee_id: null, kind: 'period', message: 'Đã chốt bảng lương tháng 11/2026.' });
    expect(sent.filter(row => row.employee_id === 3)).toEqual([{ employee_id: 3, kind: 'period', message: 'Bảng lương tháng 11/2026 đã chốt.' }]);
    expect(sent.length).toBe(7);
  });
  it('closes attendance and computes payroll at attClose, with the review deadline', async () => {
    await runCron('2027-01-03T00:05');
    const sent = await notices();
    expect(sent).toContainEqual({ employee_id: null, kind: 'period', message: 'Đã chốt bảng công và tính lương tháng 12/2026. Hạn soát lương: hết 09/01.' });
    expect(sent).toContainEqual({ employee_id: 4, kind: 'period', message: 'Bảng lương tháng 12/2026 đã tính. Kiểm tra và báo sai trước 10/01.' });
    expect(await count("SELECT count(*) AS n FROM payslip_snapshots WHERE period_key = '2026-12' AND stage = 'draft'")).toBe(7);
  });
  it('a missed night is caught up by the next read', async () => {
    const { body } = await sendJson<{ periods: Period[] }>('demo', 'GET', '/records', undefined, '2026-12-11T09:00');
    expect(body.periods[1].state).toBe('locked');
    expect(await count("SELECT count(*) AS n FROM payslip_snapshots WHERE period_key = '2026-11' AND stage = 'final'")).toBe(6);
    expect((await notices()).filter(row => row.employee_id === null)).toEqual([{ employee_id: null, kind: 'period', message: 'Đã chốt bảng lương tháng 11/2026.' }]);
  });
  it('turning period notices off stops the admin notice, employees still get theirs', async () => {
    await env.DB.prepare("UPDATE settings SET value = json_set(value, '$.period', json('false')) WHERE group_key = 'notify'").run();
    await sendJson('demo', 'GET', '/records', undefined, '2026-12-10T00:05');
    const sent = await notices();
    expect(sent.some(row => row.employee_id === null)).toBe(false);
    expect(sent.length).toBe(6);
  });
});

describe('attendance table', () => {
  it('R9 counts the running period live, one row per person in it', async () => {
    const { status, body } = await sendJson<{ period: Period; rows: Row[] }>('demo', 'GET', '/records/2026-12/attendance');
    expect(status).toBe(200);
    expect(body.rows.map(row => row.fullName)).toEqual(['Trần Văn Minh', 'Nguyễn Thị Lan', 'Lê Hoài An', 'Phạm Thu Hà', 'Đỗ Quang Huy', 'Vũ Ngọc Mai', 'Bùi Thanh Tùng']);
    expect(body.rows[0].workDays).toBeGreaterThan(0);
    expect(body.period.attendanceEditable).toBe(true);
  });
  it('gives an employee only their own row and their own reports', async () => {
    const { body } = await sendJson<{ rows: Row[]; reports: Report[] }>('lan', 'GET', '/records/2026-11/attendance');
    expect(body.rows.map(row => row.id)).toEqual([3]);
    expect((await sendJson<{ rows: Row[] }>('minh', 'GET', '/records/2026-11/payroll')).body).not.toHaveProperty('rows');
  });
  it('reads a closed period from its snapshot, even after an entry changes in the database', async () => {
    const before = (await sendJson<{ rows: Row[] }>('demo', 'GET', '/records/2026-11/attendance')).body.rows.find(row => row.id === 2)!;
    await env.DB.prepare("DELETE FROM time_entries WHERE employee_id = 2 AND work_date = '2026-11-03'").run();
    const after = (await sendJson<{ rows: Row[] }>('demo', 'GET', '/records/2026-11/attendance')).body.rows.find(row => row.id === 2)!;
    expect(after).toEqual(before);
  });
  it('answers 404 for a period outside the list or a bad key', async () => {
    for (const key of ['2026-08', '2026-13', 'abc', '2027-01']) {
      expect((await sendJson('demo', 'GET', `/records/${key}/attendance`))).toMatchObject({ status: 404, body: { error: RECORD_MESSAGES.periodNotFound } });
    }
  });
  it('lists one person’s days newest first with plan, entry and notes', async () => {
    type Day = { date: string; plan: { kind: string } | null; entry: { inAt: string; outAt: string | null } | null; worked: number | null; open: boolean; late: number; absent: boolean };
    const { body } = await sendJson<{ days: Day[]; summary: { workDays: number } }>('demo', 'GET', '/records/2026-12/attendance/5');
    expect(body.days[0]).toMatchObject({ date: '2026-12-09', open: true, worked: null, late: 12 });
    expect(body.days.map(day => day.date)).not.toContain('2026-12-06');
    expect(body.days.every((day, i) => i === 0 || day.date < body.days[i - 1].date)).toBe(true);
    expect((await sendJson('lan', 'GET', '/records/2026-12/attendance/5')).status).toBe(404);
    expect((await sendJson('lan', 'GET', '/records/2026-12/attendance/3')).status).toBe(200);
  });
  it('exports CSV for the admin only', async () => {
    const response = await request('/api/exports/attendance.csv?period=2026-11', {}, await signIn('demo'));
    expect(response.status).toBe(200);
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="bang-cong-2026-11.csv"');
    expect(response.headers.get('x-export-row-count')).toBe('6');
    const bytes = new Uint8Array(await response.clone().arrayBuffer());
    expect([...bytes.slice(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(new TextDecoder().decode(bytes.slice(-2))).toBe('\r\n');
    const text = await response.text();
    expect(text.startsWith('Nhân viên,Loại lịch,Ngày công')).toBe(true);
    expect(text.split('\r\n').length).toBe(8);
    expect((await request('/api/exports/attendance.csv?period=2026-11', {}, await signIn('lan'))).status).toBe(403);
    expect((await request('/api/exports/attendance.csv?period=x', {}, await signIn('demo'))).status).toBe(404);
  });
  it('requires authentication on /records, /attendance, /payroll and /exports/*.csv', async () => {
    for (const path of ['/records', '/records/2026-12/attendance', '/records/2026-12/attendance/2', '/records/2026-11/payroll']) {
      expect((await sendJson(null, 'GET', path)).status).toBe(401);
    }
    expect((await request('/api/exports/attendance.csv?period=2026-11')).status).toBe(401);
    expect((await request('/api/exports/payroll.csv?period=2026-11')).status).toBe(401);
  });
});

describe('payroll (O4, O5)', () => {
  it('R10 is empty before attClose and filled from the draft while under review', async () => {
    const dec = await sendJson<{ period: Period; lines: Line[] }>('demo', 'GET', '/records/2026-12/payroll');
    expect(dec.body).toMatchObject({ period: { payrollReady: false }, lines: [] });
    const { body } = await nov();
    expect(body.lines.length).toBe(6);
    for (const row of body.lines) expect(row.net).toBe(row.base + row.items.reduce((sum, item) => sum + item.amount, 0));
    expect(body.reports.map(row => row.id)).toEqual([1]);
  });
  it('shows an employee only their own payslip', async () => {
    const { body } = await nov('lan');
    expect(body.lines.map(row => row.employee)).toEqual([3]);
  });
  it('edits a computed item with a reason; the payslip shows it as changed', async () => {
    const before = await line(2);
    const item = before.items[0];
    const { status, body } = await sendJson<{ line: Line }>('demo', 'PATCH', `/records/2026-11/payroll/2/items/${encodeURIComponent(item.key)}`, { direction: 'add', value: 50000, reason: 'Thưởng thêm' });
    expect(status).toBe(200);
    expect(body.line.items[0]).toMatchObject({ amount: 50000, note: 'Sửa tay: Thưởng thêm', edited: true });
    expect(body.line.net).toBe(before.net - item.amount + 50000);
  });
  it.each([
    [{ direction: 'add', value: 50000, reason: ' ' }, 'Vui lòng nhập lý do.'],
    [{ direction: 'add', value: 0, reason: 'A' }, 'Số tiền phải lớn hơn 0.'],
    [{ direction: 'add', value: 1.5, reason: 'A' }, 'Số tiền không hợp lệ.'],
    [{ direction: 'up', value: 1, reason: 'A' }, 'Dữ liệu gửi lên không hợp lệ.'],
  ])('rejects a bad item change %#', async (body, message) => {
    const key = (await line(2)).items[0].key;
    expect((await sendJson('demo', 'PATCH', `/records/2026-11/payroll/2/items/${encodeURIComponent(key)}`, body))).toMatchObject({ status: 400, body: { error: message } });
  });
  it('removes an item and adds, edits and deletes an extra one', async () => {
    const key = (await line(2)).items[0].key;
    const removed = await sendJson<{ line: Line }>('demo', 'DELETE', `/records/2026-11/payroll/2/items/${encodeURIComponent(key)}`);
    expect(removed.body.line.items.some(item => item.key === key)).toBe(false);
    const added = await sendJson<{ line: Line }>('demo', 'POST', '/records/2026-11/payroll/2/items', { name: 'Thưởng doanh số', direction: 'add', value: 300000, reason: 'Vượt chỉ tiêu' });
    expect(added.status).toBe(201);
    const extra = added.body.line.items.find(item => item.manual)!;
    expect(extra).toMatchObject({ name: 'Thưởng doanh số', amount: 300000, note: 'Vượt chỉ tiêu' });
    const edited = await sendJson<{ line: Line }>('demo', 'PATCH', `/records/2026-11/payroll/2/items/${extra.key}`, { direction: 'subtract', value: 100000, reason: 'Trừ đồng phục' });
    expect(edited.body.line.items.find(item => item.key === extra.key)).toMatchObject({ amount: -100000, note: 'Trừ đồng phục' });
    const gone = await sendJson<{ line: Line }>('demo', 'DELETE', `/records/2026-11/payroll/2/items/${extra.key}`);
    expect(gone.body.line.items.some(item => item.manual)).toBe(false);
    expect((await sendJson('demo', 'POST', '/records/2026-11/payroll/2/items', { direction: 'add', value: 1, reason: 'A' })).body).toEqual({ error: 'Vui lòng nhập tên khoản.' });
  });
  it('answers 404 for an unknown item or person, 409 outside review, 403 for an employee', async () => {
    expect((await sendJson('demo', 'DELETE', '/records/2026-11/payroll/2/items/nope')).status).toBe(404);
    expect((await sendJson('demo', 'DELETE', '/records/2026-11/payroll/99/items/late')).status).toBe(404);
    expect((await sendJson('demo', 'POST', '/records/2026-12/payroll/2/items', { name: 'A', direction: 'add', value: 1, reason: 'A' })))
      .toMatchObject({ status: 409, body: { error: RECORD_MESSAGES.payrollNotReady } });
    expect((await sendJson('demo', 'POST', '/records/2026-10/payroll/2/items', { name: 'A', direction: 'add', value: 1, reason: 'A' })))
      .toMatchObject({ status: 409, body: { error: RECORD_MESSAGES.payrollClosed } });
    expect((await sendJson('lan', 'POST', '/records/2026-11/payroll/3/items', { name: 'A', direction: 'add', value: 1, reason: 'A' })).status).toBe(403);
    expect((await sendJson('lan', 'PATCH', '/records/2026-11/payroll/3/items/ot', { direction: 'add', value: 1000, reason: 'A' })).status).toBe(403);
    expect((await sendJson('lan', 'DELETE', '/records/2026-11/payroll/3/items/ot')).status).toBe(403);
  });
  it('freezes the payslip with its edits at payClose; changing settings later changes nothing', async () => {
    await sendJson('demo', 'POST', '/records/2026-11/payroll/2/items', { name: 'Thưởng', direction: 'add', value: 300000, reason: 'Tết' });
    const draft = await line(2);
    await env.DB.prepare("UPDATE settings SET value = json_set(value, '$.amount', 999000) WHERE group_key = 'late'").run();
    expect(await line(2)).toEqual(draft);
    const locked = await line(2, '2026-12-10T08:00');
    expect(locked).toEqual(draft);
    expect((await sendJson('demo', 'POST', '/records/2026-11/payroll/2/items', { name: 'A', direction: 'add', value: 1, reason: 'A' }, '2026-12-10T08:00')).status).toBe(409);
  });
  it('exports CSV once payroll is computed', async () => {
    const response = await request('/api/exports/payroll.csv?period=2026-11', {}, await signIn('demo'));
    expect(response.headers.get('content-disposition')).toBe('attachment; filename="bang-luong-dang-soat-2026-11.csv"');
    expect((await response.text()).split('\r\n')[0]).toBe('Nhân viên,Lương cơ bản,Cộng/trừ,Thực nhận');
    expect((await request('/api/exports/payroll.csv?period=2026-12', {}, await signIn('demo'))).status).toBe(409);
    expect((await request('/api/exports/payroll.csv?period=2026-11', {}, await signIn('lan'))).status).toBe(403);
  });
});

describe('error reports (O8)', () => {
  const send = (user: string, key: string, body: unknown) => sendJson<{ item: Report }>(user, 'POST', `/records/${key}/reports`, body);
  it('R11 an employee reports within the window and the admin is told', async () => {
    const { status, body } = await send('lan', '2026-11', { kind: 'payroll', message: ' Thiếu phụ cấp ăn trưa ' });
    expect(status).toBe(201);
    expect(body.item).toMatchObject({ employeeId: 3, kind: 'payroll', period: '2026-11', message: 'Thiếu phụ cấp ăn trưa', status: 'open' });
    expect(await notices()).toEqual([{ employee_id: null, kind: 'report', message: 'Nguyễn Thị Lan báo sai bảng lương tháng 11/2026.' }]);
    expect((await send('lan', '2026-12', { kind: 'attendance', message: 'Ngày 05/12 em ra 17:30' })).status).toBe(201);
    expect((await sendJson<{ records: number }>('demo', 'GET', '/admin/badges')).body.records).toBe(3);
  });
  it('is closed outside the window', async () => {
    for (const [key, kind] of [['2026-11', 'attendance'], ['2026-10', 'payroll'], ['2026-12', 'payroll'], ['2027-01', 'attendance']]) {
      expect((await send('lan', key, { kind, message: 'Sai' }))).toMatchObject({ status: 409, body: { error: RECORD_MESSAGES.reportClosed } });
    }
  });
  it.each([[{ kind: 'payroll', message: '  ' }, 'Vui lòng mô tả chỗ sai.'], [{ kind: 'payroll', message: 'x'.repeat(501) }, 'Tối đa 500 ký tự.'], [{ kind: 'x', message: 'A' }, 'Dữ liệu gửi lên không hợp lệ.']])(
    'rejects bad input %#', async (body, message) => {
      expect((await send('lan', '2026-11', body))).toMatchObject({ status: 400, body: { error: message } });
    });
  it('is for employees only', async () => {
    expect((await send('demo', '2026-11', { kind: 'payroll', message: 'A' }))).toMatchObject({ status: 403, body: { error: NO_ACCESS } });
  });
  it('the admin marks it handled with an optional reply; the employee is told', async () => {
    const { status, body } = await sendJson<{ item: Report }>('demo', 'POST', '/reports/1/resolve', { reply: 'Đã sửa giờ ra ngày 11/11.' });
    expect(status).toBe(200);
    expect(body.item).toMatchObject({ status: 'resolved', reply: 'Đã sửa giờ ra ngày 11/11.' });
    expect(await notices()).toEqual([{ employee_id: 3, kind: 'report', message: 'Admin đã xử lý báo sai bảng lương: Đã sửa giờ ra ngày 11/11.' }]);
    expect((await sendJson('demo', 'POST', '/reports/1/resolve', { reply: '' }))).toMatchObject({ status: 409, body: { error: RECORD_MESSAGES.reportDone } });
  });
  it('checks the reply, the id and the role', async () => {
    expect((await sendJson('demo', 'POST', '/reports/1/resolve', { reply: 'x'.repeat(201) })).body.error).toBe('Tối đa 200 ký tự.');
    expect((await sendJson('demo', 'POST', '/reports/99/resolve', { reply: '' })).status).toBe(404);
    expect((await sendJson('lan', 'POST', '/reports/1/resolve', { reply: '' })).status).toBe(403);
    const plain = await sendJson<{ item: Report }>('demo', 'POST', '/reports/1/resolve', { reply: '' });
    expect(plain.body.item.reply).toBe('');
    expect((await notices())[0].message).toBe('Admin đã xử lý báo sai bảng lương.');
  });
});
