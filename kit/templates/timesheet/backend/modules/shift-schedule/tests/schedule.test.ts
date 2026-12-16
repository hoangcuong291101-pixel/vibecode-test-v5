import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { sendJson, resetDb } from "../../../core/tests/support/timesheet-helpers";

type Day = {
  date: string; editable: boolean; holiday: { name: string; paid: boolean } | null;
  hours: { start: string; end: string; breakStart: string; breakEnd: string; custom: boolean } | null; baseHours: { start: string; end: string } | null;
  working: number[]; extra: number[]; off: { id: number; leave: string }[]; pending: number[];
  groups: { template: { id: number; name: string; start: string; end: string; tint: string }; people: number[]; count: number }[];
  att: Record<string, { inAt: string; outAt: string | null; late: number }>;
  mine: { kind: string; name: string; start?: string; end?: string; leave?: string } | null;
  myLeaves: { status: string; reason: string }[]; canLeave: boolean;
};
type View = { type: string; types: { fixed: boolean; shift: boolean }; people: { id: number; fullName: string }[]; legend: { name: string }[]; days: Day[] };
const INVALID = 'Dữ liệu gửi lên không hợp lệ.';
const get = async (user: string, query: string) => (await sendJson<View>(user, 'GET', '/schedule?' + query)).body;
const day = async (user: string, type: string, date: string) => (await get(user, `type=${type}&from=${date}&to=${date}`)).days[0];
const change = (user: string, action: 'add' | 'remove', date: string, templateId: number, employeeId: number) =>
  sendJson(user, 'POST', `/schedule/roster/${date}/${action}`, { templateId, employeeId });
beforeEach(resetDb);

describe('read the schedule (admin)', () => {
  it('R3 returns a week of office days with hours, people working, off and pending', async () => {
    const view = await get('demo', 'type=fixed&from=2026-12-07&to=2026-12-13');
    expect(view.type).toBe('fixed');
    expect(view.people.map(person => person.fullName)).toEqual(['Trần Văn Minh', 'Phạm Thu Hà', 'Bùi Thanh Tùng']);
    expect(view.days.map(item => item.date)).toEqual(['2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12', '2026-12-13']);
    const tue = view.days[1];
    expect(tue).toMatchObject({ editable: false, holiday: null, working: [2, 5, 8], off: [], hours: { start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00', custom: false } });
    expect(tue.att['5']).toEqual({ inAt: '2026-12-08T08:08', outAt: '2026-12-08T17:01', late: 8 });
    expect(view.days[2]).toMatchObject({ editable: true });
    expect(view.days[2].att['2']).toEqual({ inAt: '2026-12-09T07:58', outAt: null, late: 0 });
    expect(view.days[4]).toMatchObject({ working: [5, 8], off: [{ id: 2, leave: 'paid' }] });
    expect(view.days[5]).toMatchObject({ hours: null, working: [], baseHours: { start: '08:00', end: '17:00' } });
  });
  it('shows holidays, own hours and pending leave on their days', async () => {
    expect(await day('demo', 'fixed', '2026-12-24')).toMatchObject({ holiday: { name: 'Ngày thành lập quán', paid: true }, working: [], editable: false });
    expect((await day('demo', 'fixed', '2026-12-31')).hours).toMatchObject({ start: '08:00', end: '12:00', custom: true });
    expect((await day('demo', 'fixed', '2026-12-17')).pending).toEqual([5]);
  });
  it('lists people who clocked in on a day without schedule as extra', async () => {
    await env.DB.prepare("INSERT INTO time_entries (employee_id, work_date, in_at, out_at, source) VALUES (2, '2026-12-06', '2026-12-06T09:00', '2026-12-06T12:00', 'admin')").run();
    expect(await day('demo', 'fixed', '2026-12-06')).toMatchObject({ working: [], extra: [2] });
  });
  it('returns every shift of a day with its people (weekly pattern or the edited day)', async () => {
    const today = await day('demo', 'shift', '2026-12-09');
    expect(today.groups.map(group => [group.template.name, group.people])).toEqual([['Ca sáng', [3, 4]], ['Ca chiều', []], ['Ca tối', [6]], ['Ca đêm', []]]);
    expect(today.groups[0].count).toBe(2);
    expect(today.att['3']).toMatchObject({ inAt: '2026-12-09T06:57', outAt: null });
    const edited = await day('demo', 'shift', '2026-12-13');
    expect(edited.groups.map(group => group.people)).toEqual([[3, 7], [6], [4], []]);
    expect((await day('demo', 'shift', '2026-12-12')).pending).toEqual([6]);
    expect((await get('demo', 'type=shift&from=2026-12-01&to=2026-12-31')).legend.map(item => item.name)).toEqual(['Ca sáng', 'Ca chiều', 'Ca tối', 'Ca đêm']);
  });
  it.each([
    'type=fixed&from=2026-12-07', 'type=fixed&from=2026-12-07&to=2026-12-06', 'type=fixed&from=2026-12-01&to=2027-01-15', 'type=weekly&from=2026-12-07&to=2026-12-13',
    'type=fixed&from=07/12/2026&to=2026-12-13',
  ])('refuses the range %s', async query => {
    expect(await sendJson('demo', 'GET', '/schedule?' + query)).toEqual({ status: 400, body: { error: INVALID } });
  });
  it('requires authentication on GET /schedule', async () => {
    expect((await sendJson(null, 'GET', '/schedule?type=fixed&from=2026-12-07&to=2026-12-13')).status).toBe(401);
  });
  it('returns empty people when fixed type or both types are disabled', async () => {
    await env.DB.prepare("UPDATE settings SET value = '{\"fixed\":false,\"shift\":true}' WHERE group_key = 'types'").run();
    const oneOff = await get('demo', 'type=fixed&from=2026-12-07&to=2026-12-13');
    expect(oneOff.types).toEqual({ fixed: false, shift: true });
    expect(oneOff.people).toEqual([]);

    await env.DB.prepare("UPDATE settings SET value = '{\"fixed\":false,\"shift\":false}' WHERE group_key = 'types'").run();
    const bothOff = await get('demo', 'type=shift&from=2026-12-07&to=2026-12-13');
    expect(bothOff.types).toEqual({ fixed: false, shift: false });
    expect(bothOff.people).toEqual([]);
  });
});

describe('read the schedule (employee: only their own)', () => {
  it('R4 shows a shift worker their shift, their attendance and only their row in shifts', async () => {
    const view = await get('lan', 'type=fixed&from=2026-12-09&to=2026-12-13');
    expect(view.type).toBe('shift');
    expect(view.people).toEqual([{ id: 3, fullName: 'Nguyễn Thị Lan' }]);
    const [today, , , saturday, sunday] = view.days;
    expect(today.mine).toMatchObject({ kind: 'shift', name: 'Ca sáng', start: '07:00', end: '12:00' });
    expect(today.groups[0]).toMatchObject({ people: [3], count: 2 });
    expect(today.groups.flatMap(group => group.people)).toEqual([3]);
    expect(Object.keys(today.att)).toEqual(['3']);
    expect(today.editable).toBe(false);
    expect(view.days[1].editable).toBe(true);
    expect(saturday.mine).toMatchObject({ name: 'Ca chiều' });
    expect(sunday.mine).toMatchObject({ name: 'Ca sáng' });
    expect(today.pending).toEqual([]);
  });
  it('shows an office worker their leave and holidays, and when they may ask for leave', async () => {
    const view = await get('minh', 'type=shift&from=2026-12-08&to=2026-12-24');
    expect(view.type).toBe('fixed');
    const byDate = Object.fromEntries(view.days.map(item => [item.date, item]));
    expect(byDate['2026-12-11']).toMatchObject({ mine: { kind: 'leave', leave: 'paid', name: 'Nghỉ có lương' }, myLeaves: [{ status: 'paid', reason: 'Việc gia đình' }], canLeave: false });
    expect(byDate['2026-12-10']).toMatchObject({ canLeave: true, editable: false, mine: { kind: 'fixed', start: '08:00' } });
    expect(byDate['2026-12-08'].canLeave).toBe(false);
    expect(byDate['2026-12-24'].mine).toMatchObject({ kind: 'holiday', name: 'Ngày thành lập quán' });
    expect(byDate['2026-12-11'].working).toEqual([]);
    expect(byDate['2026-12-11'].off).toEqual([{ id: 2, leave: 'paid' }]);
  });
  it('is closed to an employee whose schedule type is off', async () => {
    await env.DB.prepare("UPDATE settings SET value = '{\"fixed\":true,\"shift\":false}' WHERE group_key = 'types'").run();
    expect(await sendJson('lan', 'GET', '/schedule?type=shift&from=2026-12-09&to=2026-12-09')).toEqual({ status: 403, body: { error: 'Bạn không có quyền xem trang này.' } });
  });
});

describe('own hours of an office day (O2)', () => {
  it('R5 sets, resets to the default by saving it, and removes own hours', async () => {
    expect((await sendJson('demo', 'PUT', '/schedule/day-hours/2026-12-10', { start: '09:00', end: '16:00' })).status).toBe(200);
    expect((await day('demo', 'fixed', '2026-12-10')).hours).toMatchObject({ start: '09:00', end: '16:00', custom: true });
    await sendJson('demo', 'PUT', '/schedule/day-hours/2026-12-10', { start: '08:00', end: '17:00' });
    expect((await day('demo', 'fixed', '2026-12-10')).hours).toMatchObject({ custom: false });
    expect((await sendJson('demo', 'DELETE', '/schedule/day-hours/2026-12-31')).status).toBe(200);
    expect((await day('demo', 'fixed', '2026-12-31')).hours).toMatchObject({ start: '08:00', end: '17:00', custom: false });
  });
  it('can make a weekend day a working day', async () => {
    await sendJson('demo', 'PUT', '/schedule/day-hours/2026-12-12', { start: '09:00', end: '12:00' });
    expect(await day('demo', 'fixed', '2026-12-12')).toMatchObject({ hours: { start: '09:00', end: '12:00', custom: true }, working: [2, 5, 8] });
  });
  it.each([
    ['2026-12-08', { start: '09:00', end: '16:00' }, 409, 'Chỉ sửa được ngày từ hôm nay trong kỳ công đang mở.'],
    ['2026-12-24', { start: '09:00', end: '16:00' }, 409, 'Ngày lễ không đặt giờ riêng.'],
    ['2026-12-10', { start: '16:00', end: '09:00' }, 400, 'Giờ kết thúc phải sau giờ bắt đầu.'],
    ['2026-12-10', { start: '9h', end: '16:00' }, 400, 'Giờ kết thúc phải sau giờ bắt đầu.'],
    ['2026-13-40', { start: '09:00', end: '16:00' }, 404, 'Không tìm thấy mục này.'],
  ])('refuses %s %j', async (date, body, status, error) => {
    expect(await sendJson('demo', 'PUT', '/schedule/day-hours/' + date, body)).toEqual({ status, body: { error } });
  });
  it('is for the admin only', async () => {
    expect((await sendJson('minh', 'PUT', '/schedule/day-hours/2026-12-10', { start: '09:00', end: '16:00' })).status).toBe(403);
    expect((await sendJson('minh', 'DELETE', '/schedule/day-hours/2026-12-31')).status).toBe(403);
  });
});

describe('people in a shift on one day (O2)', () => {
  it('R6 admin adds and removes people; the day then keeps its own list', async () => {
    expect((await change('demo', 'add', '2026-12-10', 2, 6)).status).toBe(200);
    const thursday = await day('demo', 'shift', '2026-12-10');
    expect(thursday.groups.map(group => [group.template.id, group.people])).toEqual([[1, [3]], [2, [7, 6]], [4, []], [3, [4]]]);
    await change('demo', 'remove', '2026-12-10', 3, 4);
    expect((await day('demo', 'shift', '2026-12-10')).groups.map(group => group.people)).toEqual([[3], [7, 6], [], []]);
    // The weekly pattern no longer applies to that day, other days keep it.
    await env.DB.prepare("UPDATE standing_shifts SET shifts = '[4,4,4,4,4,4,4]' WHERE employee_id = 6").run();
    expect((await day('demo', 'shift', '2026-12-10')).groups[2].people).toEqual([]);
    expect((await day('demo', 'shift', '2026-12-11')).groups.find(group => group.template.id === 4)!.people).toContain(6);
  });
  it.each([
    ['add', '2026-12-10', 2, 3, 409, 'Người này đã có ca khác ngày này.'],
    ['remove', '2026-12-09', 1, 3, 409, 'Không bỏ được: người này đã chấm công ngày này.'],
    ['add', '2026-12-08', 2, 7, 409, 'Chỉ sửa được ngày từ hôm nay trong kỳ công đang mở.'],
    ['add', '2026-12-10', 2, 2, 400, 'Nhân viên này không thuộc lịch theo ca.'],
    ['add', '2026-12-10', 99, 7, 400, 'Ca mẫu không áp dụng ngày này.'],
    ['remove', '2026-12-10', 2, 6, 404, 'Người này không có trong ca này.'],
  ] as const)('%s on %s shift %d person %d → %d', async (action, date, template, person, status, error) => {
    expect(await change('demo', action, date, template, person)).toEqual({ status, body: { error } });
  });
  it('refuses to add someone on approved leave', async () => {
    await env.DB.prepare("INSERT INTO leave_requests (employee_id, start_date, end_date, reason, created_date, status) VALUES (7, '2026-12-15', '2026-12-15', 'x', '2026-12-09', 'paid')").run();
    expect(await change('demo', 'add', '2026-12-15', 1, 7)).toEqual({ status: 409, body: { error: 'Người này nghỉ ngày này.' } });
  });
  it.each([[{}], [{ templateId: 1 }], [{ templateId: 1, employeeId: '7' }]])('asks to pick someone (%j)', async body => {
    expect((await sendJson('demo', 'POST', '/schedule/roster/2026-12-10/add', body)).status).toBe(400);
  });
  it('an employee with the right changes only their own place, from tomorrow', async () => {
    expect((await change('lan', 'remove', '2026-12-12', 2, 3)).status).toBe(200);
    expect((await change('lan', 'add', '2026-12-12', 4, 3)).status).toBe(200);
    expect((await day('demo', 'shift', '2026-12-12')).groups.find(group => group.template.id === 4)!.people).toContain(3);
    expect(await change('lan', 'add', '2026-12-09', 2, 3)).toEqual({ status: 403, body: { error: 'Bạn không có quyền sửa ca ngày này.' } });
    expect((await change('lan', 'remove', '2026-12-12', 1, 7)).status).toBe(403);
    expect((await change('huy', 'remove', '2026-12-12', 4, 6)).status).toBe(403);
    expect((await change('minh', 'add', '2026-12-12', 4, 2)).status).toBe(403);
  });
});
