import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { sendJson, resetDb } from "../../../core/tests/support/timesheet-helpers";

type Person = {
  id: number; fullName: string; scheduleType: string; group: string; status: string; plan: { kind: string; name: string; start?: string } | null;
  entry: { id: number; date: string; inAt: string; outAt: string | null; source: string; reason: string } | null;
  late: number; overdue: boolean; absent: boolean; locked: boolean; active: boolean;
};
type Board = { people: Person[]; scheduledToday: number };
type Mine = { me: Person; week: { date: string; plan: { kind: string; name: string } | null }[]; period: { key: string; label: string; worked: number; ot: number; upto: string }; leaveLeft: number };
const notices = async () => (await env.DB.prepare('SELECT employee_id, kind, message FROM notifications WHERE id > 8 ORDER BY id').all()).results;
const entry = async (id: number, date: string) => env.DB.prepare('SELECT in_at, out_at, source, reason FROM time_entries WHERE employee_id = ? AND work_date = ?').bind(id, date).first();
beforeEach(resetDb);

describe('today board (admin, O3)', () => {
  it('R1 puts everyone in one of four columns', async () => {
    const { body } = await sendJson<Board>('demo', 'GET', '/clock');
    const group = Object.fromEntries(body.people.map(person => [person.fullName, person.group]));
    expect(group).toEqual({ 'Trần Văn Minh': 'working', 'Phạm Thu Hà': 'working', 'Bùi Thanh Tùng': 'waiting', 'Nguyễn Thị Lan': 'working',
      'Lê Hoài An': 'waiting', 'Đỗ Quang Huy': 'waiting', 'Vũ Ngọc Mai': 'off' });
    expect(body.scheduledToday).toBe(6);
    const ha = body.people.find(person => person.id === 5)!;
    expect(ha).toMatchObject({ late: 12, status: 'Đang trong ca · Trễ 12 phút', entry: { inAt: '2026-12-09T08:12', outAt: null, source: 'employee' } });
    expect(body.people.find(person => person.id === 8)).toMatchObject({ overdue: true, status: 'Chưa chấm công', plan: { kind: 'fixed', start: '08:00' } });
    expect(body.people.find(person => person.id === 6)).toMatchObject({ overdue: false, plan: { name: 'Ca tối' } });
    expect(body.people.find(person => person.id === 7)!.status).toBe('Ngày nghỉ');
  });
  it('moves people whose shift is over without clocking in to "absent"', async () => {
    const { body } = await sendJson<Board>('demo', 'GET', '/clock', undefined, '2026-12-09T13:00');
    expect(body.people.find(person => person.id === 4)).toMatchObject({ group: 'off', absent: true, status: 'Vắng' });
  });
  it('is the employee home for an employee: own card, this week, hours of the period, leave left', async () => {
    const { body } = await sendJson<Mine>('lan', 'GET', '/clock');
    expect(body.me).toMatchObject({ id: 3, group: 'working', status: 'Đang trong ca · Đúng giờ' });
    expect(body.week.map(day => day.date)).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
    expect(body.week[2].plan).toMatchObject({ kind: 'shift', name: 'Ca sáng' });
    expect(body.period).toMatchObject({ key: '2026-12', label: 'Tháng 12/2026', upto: '2026-12-08' });
    expect(body.period.worked).toBeGreaterThan(0);
    expect(body.leaveLeft).toBe(12);
    expect(body).not.toHaveProperty('people');
  });
  it('requires authentication on clock and attendance endpoints', async () => {
    expect((await sendJson(null, 'GET', '/clock')).status).toBe(401);
    expect((await sendJson(null, 'POST', '/clock/in', {})).status).toBe(401);
    expect((await sendJson(null, 'POST', '/clock/out', {})).status).toBe(401);
    expect((await sendJson(null, 'PUT', '/attendance/2/2026-12-08', { inTime: '08:00', outAt: '', reason: 'x' })).status).toBe(401);
  });
});

describe('clock in and out (O3, O7)', () => {
  it('R2 admin clocks someone in now: late minutes and two admin notices', async () => {
    const { status, body } = await sendJson<{ late: number }>('demo', 'POST', '/clock/in', { employeeId: 8 });
    expect(status).toBe(200);
    expect(body.late).toBe(15);
    expect(await entry(8, '2026-12-09')).toEqual({ in_at: '2026-12-09T08:15', out_at: null, source: 'admin', reason: '' });
    expect(await notices()).toEqual([
      { employee_id: null, kind: 'clock', message: 'Bùi Thanh Tùng đã vào Hành chính lúc 08:15.' },
      { employee_id: null, kind: 'late', message: 'Bùi Thanh Tùng vào ca muộn 15 phút.' },
    ]);
    expect(await sendJson('demo', 'POST', '/clock/in', { employeeId: 8 })).toEqual({ status: 409, body: { error: 'Đang có lượt chưa ra ca.' } });
    await sendJson('demo', 'POST', '/clock/out', { employeeId: 8 }, '2026-12-09T08:30');
    expect(await sendJson('demo', 'POST', '/clock/in', { employeeId: 8 }, '2026-12-09T08:40')).toEqual({ status: 409, body: { error: 'Hôm nay đã có lượt chấm công.' } });
  });
  it('clocks in someone without schedule today (counted as overtime), no late notice', async () => {
    expect((await sendJson<{ late: number }>('demo', 'POST', '/clock/in', { employeeId: 7 }, '2026-12-09T13:00')).body.late).toBe(0);
    expect(await notices()).toEqual([{ employee_id: null, kind: 'clock', message: 'Vũ Ngọc Mai đã vào ca ngoài lịch lúc 13:00.' }]);
  });
  it('an employee clocks themselves out, and only themselves', async () => {
    expect(await sendJson('lan', 'POST', '/clock/in', {})).toEqual({ status: 409, body: { error: 'Đang có lượt chưa ra ca.' } });
    expect((await sendJson('lan', 'POST', '/clock/out', {}, '2026-12-09T12:05')).status).toBe(200);
    expect(await entry(3, '2026-12-09')).toMatchObject({ out_at: '2026-12-09T12:05' });
    expect(await notices()).toEqual([{ employee_id: null, kind: 'clock', message: 'Nguyễn Thị Lan đã ra ca lúc 12:05.' }]);
    expect(await sendJson('lan', 'POST', '/clock/out', {})).toEqual({ status: 409, body: { error: 'Chưa vào ca.' } });
    expect(await sendJson('lan', 'POST', '/clock/in', { employeeId: 2 })).toEqual({ status: 403, body: { error: 'Bạn không có quyền xem trang này.' } });
    expect(await sendJson('lan', 'POST', '/clock/out', { employeeId: 2 })).toEqual({ status: 403, body: { error: 'Bạn không có quyền xem trang này.' } });
  });
  it('closes an overnight shift on the next day', async () => {
    expect((await sendJson('huy', 'POST', '/clock/in', {}, '2026-12-09T22:00')).status).toBe(200);
    expect((await sendJson('huy', 'POST', '/clock/out', {}, '2026-12-10T06:00')).status).toBe(200);
    expect(await entry(6, '2026-12-09')).toMatchObject({ in_at: '2026-12-09T22:00', out_at: '2026-12-10T06:00' });
  });
  it('allows clocking in on a holiday (late: 0) or an approved leave day', async () => {
    const onHoliday = await sendJson<{ late: number }>('demo', 'POST', '/clock/in', { employeeId: 8 }, '2026-12-24T09:00');
    expect(onHoliday).toEqual({ status: 200, body: { late: 0 } });
    await sendJson('minh', 'POST', '/clock/out', {}, '2026-12-09T17:00');
    const onLeave = await sendJson<{ late: number }>('minh', 'POST', '/clock/in', {}, '2026-12-11T09:00');
    expect(onLeave).toEqual({ status: 200, body: { late: 60 } });
  });
  it('tells the overtime when clocking out late', async () => {
    const { body } = await sendJson<{ ot: number }>('demo', 'POST', '/clock/out', { employeeId: 2 }, '2026-12-09T18:30');
    expect(body.ot).toBe(92);
    expect((await notices())[0]).toMatchObject({ message: 'Trần Văn Minh đã ra ca lúc 18:30, tăng ca 1 giờ 32 phút.' });
  });
  it('refuses to close an entry open for more than 24 hours', async () => {
    await env.DB.prepare("UPDATE time_entries SET out_at = NULL WHERE employee_id = 6 AND work_date = '2026-12-08'").run();
    expect(await sendJson('demo', 'POST', '/clock/out', { employeeId: 6 }, '2026-12-09T18:00')).toEqual({ status: 409, body: { error: 'Lượt mở quá 24 giờ. Admin cần bổ sung giờ ra.' } });
  });
  it('respects the admin notice settings', async () => {
    await env.DB.prepare("UPDATE settings SET value = '{\"clock\":false,\"late\":true,\"leave\":true,\"advance\":true,\"report\":true,\"period\":true}' WHERE group_key = 'notify'").run();
    await sendJson('demo', 'POST', '/clock/in', { employeeId: 8 });
    expect((await notices()).map(row => row.kind)).toEqual(['late']);
  });
  it.each([
    [{ employeeId: 99 }, 404, 'Không tìm thấy nhân viên này.'],
    [{ employeeId: 'x' }, 400, 'Dữ liệu gửi lên không hợp lệ.'],
  ])('refuses %j', async (body, status, error) => {
    expect(await sendJson('demo', 'POST', '/clock/in', body)).toEqual({ status, body: { error } });
  });
  it('refuses people who stopped working', async () => {
    await env.DB.prepare('UPDATE employees SET active = 0 WHERE id = 6').run();
    expect(await sendJson('demo', 'POST', '/clock/in', { employeeId: 6 })).toEqual({ status: 409, body: { error: 'Nhân viên này đang ngừng hoạt động.' } });
  });
});

describe('admin types the times of a day (O3)', () => {
  const put = (id: number, date: string, body: unknown, now?: string) => sendJson('demo', 'PUT', `/attendance/${id}/${date}`, body, now);
  it('R3 needs a reason to change an existing entry and saves it as manual', async () => {
    expect(await put(8, '2026-12-08', { inTime: '08:00', outAt: '2026-12-08T17:00', reason: '' })).toEqual({ status: 400, body: { error: 'Vui lòng nhập lý do sửa.' } });
    expect((await put(8, '2026-12-08', { inTime: '08:00', outAt: '2026-12-08T17:00', reason: 'Quên bấm' })).status).toBe(200);
    expect(await entry(8, '2026-12-08')).toEqual({ in_at: '2026-12-08T08:00', out_at: '2026-12-08T17:00', source: 'manual', reason: 'Quên bấm' });
  });
  it('adds an entry without reason, an open one too, and closes an open entry', async () => {
    expect((await put(7, '2026-12-09', { inTime: '07:00', outAt: '', reason: '' })).status).toBe(200);
    expect(await entry(7, '2026-12-09')).toMatchObject({ in_at: '2026-12-09T07:00', out_at: null });
    expect((await put(6, '2026-12-08', { inTime: '17:08', outAt: '2026-12-09T01:30', reason: 'Ca kéo dài' })).status).toBe(200);
  });
  it.each([
    [7, '2026-12-09', { inTime: '09:00', outAt: '', reason: '' }, 400, 'Giờ vào không thể ở tương lai.'],
    [2, '2026-11-20', { inTime: '08:00', outAt: '2026-11-20T17:00', reason: 'x' }, 409, 'Kỳ công này đã chốt.'],
    [8, '2026-12-08', { inTime: '08:00', outAt: '2026-12-08T07:00', reason: 'x' }, 400, 'Giờ ra phải sau giờ vào, trong vòng 24 giờ và không ở tương lai.'],
    [8, '2026-12-08', { inTime: '08:00', outAt: '2026-12-09T09:00', reason: 'x' }, 400, 'Giờ ra phải sau giờ vào, trong vòng 24 giờ và không ở tương lai.'],
    [7, '2026-12-08', { inTime: '08:00', outAt: '2026-12-09T09:00', reason: '' }, 400, 'Giờ ra phải sau giờ vào, trong vòng 24 giờ và không ở tương lai.'],
    [6, '2026-12-07', { inTime: '23:30', outAt: '2026-12-08T17:30', reason: 'x' }, 409, 'Lượt này trùng giờ với một lượt khác của nhân viên.'],
    [7, '2026-12-10', { inTime: '08:00', outAt: '', reason: '' }, 400, 'Chọn ngày trong kỳ, từ ngày vào làm đến hôm nay.'],
    [4, '2026-11-30', { inTime: '08:00', outAt: '', reason: '' }, 409, 'Kỳ công này đã chốt.'],
    [7, '2026-12-08', { inTime: '', outAt: '', reason: '' }, 400, 'Vui lòng nhập giờ vào.'],
    [99, '2026-12-08', { inTime: '08:00', outAt: '', reason: '' }, 404, 'Không tìm thấy nhân viên này.'],
  ])('person %d on %s %j → %d', async (id, date, body, status, error) => {
    expect(await put(id, date, body)).toEqual({ status, body: { error } });
  });
  it('refuses a day before the person started', async () => {
    await env.DB.prepare("UPDATE employees SET start_date = '2026-12-05' WHERE id = 7").run();
    expect((await put(7, '2026-12-04', { inTime: '08:00', outAt: '2026-12-04T12:00', reason: 'x' })).body).toEqual({ error: 'Chọn ngày trong kỳ, từ ngày vào làm đến hôm nay.' });
  });
  it('is for the admin only', async () => {
    expect((await sendJson('lan', 'PUT', '/attendance/3/2026-12-08', { inTime: '07:00', outAt: '', reason: 'x' })).status).toBe(403);
  });
});
