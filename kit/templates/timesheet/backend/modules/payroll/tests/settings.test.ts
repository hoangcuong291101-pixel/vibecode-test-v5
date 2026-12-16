import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { sendJson, request, resetDb, signIn } from "../../../core/tests/support/timesheet-helpers";

type View = {
  settings: Record<string, Record<string, unknown>>;
  fixed: { days: number[]; start: string; end: string; breakStart: string; breakEnd: string } | null;
  dayHours: { date: string; start: string; end: string }[];
  templates: { id: number; name: string; start: string; end: string; tint: string }[];
  holidays: { id: number; name: string; start: string; end: string; paid: boolean }[];
  rules: { id: number; name: string; direction: string; unit: string; value: number; description: string; scope: string | number }[];
  shiftPeople: { id: number; fullName: string; position: string; canEditOwnShifts: boolean; pattern: (number | null)[] }[];
  counts: { fixed: number; shift: number }; pendingLeaves: number;
};
const INVALID = 'Dữ liệu gửi lên không hợp lệ.';
const CONFIG_DATE = 'Chọn ngày từ hôm nay trong kỳ đang mở.';
const view = async () => (await sendJson<View>('demo', 'GET', '/settings')).body;
const rows = async (sql: string) => (await env.DB.prepare(sql).all()).results;
const closeOpenEntries = (ids: string) => env.DB.prepare(`UPDATE time_entries SET out_at = '2026-12-09T08:14' WHERE out_at IS NULL AND employee_id IN (${ids})`).run();
beforeEach(resetDb);

describe('read settings', () => {
  it('R12 returns every group with the seed values', async () => {
    const { status, body } = await sendJson<View>('demo', 'GET', '/settings');
    expect(status).toBe(200);
    expect(body.settings).toEqual({
      types: { fixed: true, shift: true },
      typeDefaults: { fixed: { kind: 'monthly', amount: 8000000 }, shift: { kind: 'hourly', amount: 28000 } },
      late: { grace: 5, penalty: true, amount: 20000 },
      overtime: { enabled: true, minMinutes: 30, mode: 'multiplier', weekday: 1.5, holiday: 3, amount: 40000 },
      leave: { paidDays: 12 }, advance: { enabled: true, percent: 50, perPeriod: 2 },
      period: { startDay: 1, attendanceAfter: 3, payrollAfter: 7 },
      notify: { clock: true, late: true, leave: true, advance: true, report: true, period: true },
    });
    expect(body.fixed).toEqual({ days: [0, 1, 2, 3, 4], start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00' });
    expect(body.dayHours).toEqual([{ date: '2026-12-31', start: '08:00', end: '12:00' }]);
    expect(body.templates.map(item => [item.name, item.start, item.end, item.tint])).toEqual([
      ['Ca sáng', '07:00', '12:00', 'amber'], ['Ca chiều', '12:00', '17:00', 'sky'], ['Ca tối', '17:00', '22:00', 'violet'], ['Ca đêm', '22:00', '06:00', 'rose']]);
    expect(body.holidays.map(item => item.name)).toEqual(['Ngày thành lập quán', 'Tết Dương lịch', 'Tết Nguyên đán']);
    expect(body.rules).toEqual([
      { id: 1, name: 'Phụ cấp gửi xe', direction: 'add', unit: 'money', value: 100000, description: '', scope: 'all' },
      { id: 3, name: 'Phụ cấp ăn trưa', direction: 'add', unit: 'perDay', value: 30000, description: '', scope: 'fixed' },
      { id: 2, name: 'Bảo hiểm (phần người lao động)', direction: 'subtract', unit: 'percent', value: 10.5, description: '', scope: 'fixed' },
    ]);
    expect(body.shiftPeople.map(item => [item.fullName, item.canEditOwnShifts])).toEqual([['Nguyễn Thị Lan', true], ['Lê Hoài An', false], ['Đỗ Quang Huy', false], ['Vũ Ngọc Mai', false]]);
    expect(body.shiftPeople[0].pattern).toEqual([1, 1, 1, 1, 1, 2, null]);
    expect(body.counts).toEqual({ fixed: 3, shift: 4 });
    expect(body.pendingLeaves).toBe(2);
  });
  it.each([
    ['GET', '/settings'], ['PATCH', '/settings/types'], ['PATCH', '/settings/type-default/shift'], ['PATCH', '/settings/late'], ['PATCH', '/settings/fixed'],
    ['DELETE', '/settings/day-hours/2026-12-31'], ['POST', '/settings/templates'], ['PATCH', '/settings/templates/1'],
    ['POST', '/settings/holidays'], ['PATCH', '/settings/holidays/1'], ['DELETE', '/settings/holidays/1'],
    ['POST', '/settings/rules'], ['PATCH', '/settings/rules/1'], ['DELETE', '/settings/rules/1'],
    ['PUT', '/settings/standing/3'], ['PATCH', '/settings/own-shift/3'],
  ])('%s %s is for the admin only', async (method, path) => {
    expect(await sendJson('lan', method, path, method === 'GET' || method === 'DELETE' ? undefined : {})).toEqual({ status: 403, body: { error: 'Bạn không có quyền xem trang này.' } });
    expect((await sendJson(null, method, path)).status).toBe(401);
  });
});

describe('schedule types (O2)', () => {
  it('R13 needs at least one type and a clean list', async () => {
    expect((await sendJson('demo', 'PATCH', '/settings/types', { types: [] })).body).toEqual({ error: 'Chọn ít nhất một loại lịch.' });
    expect((await sendJson('demo', 'PATCH', '/settings/types', { types: ['weekly'] })).body).toEqual({ error: INVALID });
  });
  it('is blocked while someone of the type being turned off is still clocked in', async () => {
    expect(await sendJson('demo', 'PATCH', '/settings/types', { types: ['fixed'] })).toEqual({ status: 409, body: { error: 'Bổ sung giờ ra cho nhân viên thuộc loại sắp tắt.' } });
  });
  it('turns a type off: its active profiles stop and are signed out; turning it on again does not reactivate them', async () => {
    const lan = await signIn('lan');
    await closeOpenEntries('3');
    const { status, body } = await sendJson<View>('demo', 'PATCH', '/settings/types', { types: ['fixed'] });
    expect(status).toBe(200);
    expect(body.settings.types).toEqual({ fixed: true, shift: false });
    expect(await rows("SELECT id, active, inactive_since FROM employees WHERE schedule_type = 'shift' ORDER BY id")).toEqual(
      [3, 4, 6, 7].map(id => ({ id, active: 0, inactive_since: '2026-12-09' })));
    expect((await request('/api/auth/me', {}, lan)).status).toBe(401);
    expect((await sendJson<View>('demo', 'PATCH', '/settings/types', { types: ['fixed', 'shift'] })).body.counts).toEqual({ fixed: 3, shift: 0 });
  });
});

describe('single-value groups', () => {
  it('R14 saves the pay default of one type', async () => {
    const { body } = await sendJson<View>('demo', 'PATCH', '/settings/type-default/shift', { kind: 'hourly', amount: 30000 });
    expect(body.settings.typeDefaults).toEqual({ fixed: { kind: 'monthly', amount: 8000000 }, shift: { kind: 'hourly', amount: 30000 } });
    expect((await sendJson('demo', 'PATCH', '/settings/type-default/shift', { kind: 'hourly', amount: 0 })).body).toEqual({ error: 'Mức lương phải lớn hơn 0.' });
    expect(await sendJson('demo', 'PATCH', '/settings/type-default/weekly', { kind: 'hourly', amount: 1 })).toEqual({ status: 404, body: { error: 'Không tìm thấy mục này.' } });
  });
  it('saves office hours from today; a second save the same day replaces it', async () => {
    const hours = { days: [0, 1, 2, 3, 4, 5], start: '07:30', end: '16:30', breakStart: '', breakEnd: '' };
    expect((await sendJson<View>('demo', 'PATCH', '/settings/fixed', hours)).body.fixed).toEqual(hours);
    await sendJson('demo', 'PATCH', '/settings/fixed', { ...hours, start: '08:00' });
    expect(await rows('SELECT effective_date, start_time FROM fixed_hours ORDER BY effective_date')).toEqual([
      { effective_date: '2025-01-01', start_time: '08:00' }, { effective_date: '2026-12-09', start_time: '08:00' }]);
  });
  it.each([
    [{ days: [], start: '08:00', end: '17:00', breakStart: '', breakEnd: '' }, 'Chọn ít nhất một ngày làm.'],
    [{ days: [0], start: '08:00', end: '08:00', breakStart: '', breakEnd: '' }, 'Giờ ra phải sau giờ vào.'],
    [{ days: [0], start: '08:00', end: '17:00', breakStart: '13:00', breakEnd: '12:00' }, 'Giờ nghỉ trưa kết thúc phải sau giờ bắt đầu.'],
    [{ days: [0], start: '08:00', end: '17:00', breakStart: '07:00', breakEnd: '08:30' }, 'Giờ nghỉ trưa phải nằm trong giờ làm.'],
    [{ days: [7], start: '08:00', end: '17:00', breakStart: '', breakEnd: '' }, INVALID],
  ])('refuses office hours %j', async (body, error) => {
    expect((await sendJson('demo', 'PATCH', '/settings/fixed', body)).body).toEqual({ error });
  });
  it('keeps the amount that is not in use (late penalty off, overtime paid by multiplier)', async () => {
    expect((await sendJson<View>('demo', 'PATCH', '/settings/late', { grace: 10, penalty: false })).body.settings.late).toEqual({ grace: 10, penalty: false, amount: 20000 });
    const ot = { enabled: false, minMinutes: 0, mode: 'amount', weekday: '', holiday: 2.5, amount: 50000 };
    expect((await sendJson<View>('demo', 'PATCH', '/settings/overtime', ot)).body.settings.overtime).toEqual({ ...ot, weekday: 1.5 });
  });
  it('saves leave, advance, period and notification groups', async () => {
    expect((await sendJson<View>('demo', 'PATCH', '/settings/leave', { paidDays: 14 })).body.settings.leave).toEqual({ paidDays: 14 });
    expect((await sendJson<View>('demo', 'PATCH', '/settings/advance', { enabled: false, percent: 30, perPeriod: 1 })).body.settings.advance).toEqual({ enabled: false, percent: 30, perPeriod: 1 });
    expect((await sendJson<View>('demo', 'PATCH', '/settings/period', { startDay: 26, attendanceAfter: 5, payrollAfter: 4 })).body.settings.period).toEqual({ startDay: 26, attendanceAfter: 5, payrollAfter: 4 });
    const off = { clock: false, late: false, leave: false, advance: false, report: false, period: true };
    expect((await sendJson<View>('demo', 'PATCH', '/settings/notify', off)).body.settings.notify).toEqual(off);
  });
  it.each([
    ['late', { grace: 121, penalty: false }, 'Nhập số phút từ 0 đến 120.'],
    ['late', { grace: 5, penalty: true, amount: 0 }, 'Số tiền phải lớn hơn 0.'],
    ['overtime', { enabled: true, minMinutes: 30, mode: 'multiplier', weekday: 0.5, holiday: 3, amount: 1 }, 'Nhập hệ số từ 1 đến 10.'],
    ['leave', { paidDays: 61 }, 'Nhập số ngày từ 0 đến 60.'],
    ['leave', { paidDays: '12' }, 'Nhập số ngày từ 0 đến 60.'],
    ['advance', { enabled: true, percent: 101, perPeriod: 2 }, 'Nhập từ 1 đến 100.'],
    ['period', { startDay: 29, attendanceAfter: 3, payrollAfter: 7 }, 'Nhập ngày từ 1 đến 28.'],
    ['notify', { clock: true }, INVALID],
    ['nothing', {}, 'Không tìm thấy đường dẫn này.'],
  ])('refuses %s %j', async (group, body, error) => {
    expect((await sendJson('demo', 'PATCH', '/settings/' + group, body)).body).toEqual({ error });
  });
  it('removes the own hours of a coming day, not of a closed one', async () => {
    expect((await sendJson<View>('demo', 'DELETE', '/settings/day-hours/2026-12-31')).body.dayHours).toEqual([]);
    expect(await sendJson('demo', 'DELETE', '/settings/day-hours/2026-12-31')).toEqual({ status: 404, body: { error: 'Không tìm thấy mục này.' } });
    await env.DB.prepare("INSERT INTO day_hours (work_date, start_time, end_time) VALUES ('2026-11-20', '08:00', '12:00')").run();
    expect(await sendJson('demo', 'DELETE', '/settings/day-hours/2026-11-20')).toEqual({ status: 409, body: { error: CONFIG_DATE } });
    expect((await sendJson('demo', 'DELETE', '/settings/day-hours/abc')).status).toBe(404);
  });
});

describe('shift templates, holidays and pay rules (versions by date)', () => {
  const template = { name: 'Ca gãy', start: '10:00', end: '14:00', tint: 'teal', date: '2026-12-09' };
  it('R15 adds a template from today and changes one from a later day', async () => {
    const created = await sendJson<View>('demo', 'POST', '/settings/templates', template);
    expect(created.status).toBe(201);
    expect(created.body.templates.map(item => item.name)).toContain('Ca gãy');
    const later = await sendJson<View>('demo', 'PATCH', '/settings/templates/1', { ...template, name: 'Ca sáng sớm', start: '06:00', end: '11:00', tint: 'amber', date: '2026-12-14' });
    expect(later.body.templates[0]).toMatchObject({ id: 1, name: 'Ca sáng', start: '07:00' });
    expect(await rows('SELECT effective_date, name FROM shift_template_versions WHERE template_id = 1 ORDER BY effective_date')).toEqual([
      { effective_date: '2025-01-01', name: 'Ca sáng' }, { effective_date: '2026-12-14', name: 'Ca sáng sớm' }]);
  });
  it.each([
    [{ date: '2026-12-08' }, CONFIG_DATE], [{ date: '2026-11-30' }, CONFIG_DATE], [{ end: '10:00' }, 'Giờ kết thúc phải khác giờ bắt đầu.'],
    [{ name: '' }, 'Vui lòng nhập tên ca.'], [{ tint: 'pink' }, INVALID],
  ])('refuses template %j', async (over, error) => {
    expect((await sendJson('demo', 'POST', '/settings/templates', { ...template, ...over })).body).toEqual({ error });
  });
  it('answers 404 for an unknown template', async () => {
    expect((await sendJson('demo', 'PATCH', '/settings/templates/99', template)).status).toBe(404);
  });

  const holiday = { name: 'Giỗ Tổ', start: '2027-04-16', end: '2027-04-16', paid: true };
  it('adds, edits and deletes holidays', async () => {
    const created = await sendJson<View>('demo', 'POST', '/settings/holidays', holiday);
    expect(created.status).toBe(201);
    expect(created.body.holidays.at(-1)).toMatchObject(holiday);
    expect((await sendJson<View>('demo', 'PATCH', '/settings/holidays/3', { name: 'Tết', start: '2027-02-05', end: '2027-02-12', paid: false })).body.holidays[2])
      .toEqual({ id: 3, name: 'Tết', start: '2027-02-05', end: '2027-02-12', paid: false });
    expect((await sendJson<View>('demo', 'DELETE', '/settings/holidays/2')).body.holidays.map(item => item.id)).not.toContain(2);
  });
  it.each([
    [{ start: '2027-02-10', end: '2027-02-12' }, 'Trùng với một ngày lễ khác.'],
    [{ start: '2026-11-20', end: '2026-11-20' }, 'Ngày này thuộc kỳ công đã chốt.'],
    [{ end: '2027-05-01' }, 'Chọn ngày kết thúc từ ngày bắt đầu, tối đa 15 ngày.'],
    [{ name: ' ' }, 'Vui lòng nhập tên ngày lễ.'],
  ])('refuses holiday %j', async (over, error) => {
    expect((await sendJson('demo', 'POST', '/settings/holidays', { ...holiday, ...over })).body).toEqual({ error });
  });
  it('keeps a holiday of a closed period as it is', async () => {
    await env.DB.prepare("INSERT INTO holidays (id, name, start_date, end_date, paid) VALUES (9, 'Lễ cũ', '2026-11-16', '2026-11-16', 1)").run();
    expect(await sendJson('demo', 'DELETE', '/settings/holidays/9')).toEqual({ status: 409, body: { error: 'Ngày lễ thuộc kỳ công đã chốt.' } });
    expect((await sendJson('demo', 'PATCH', '/settings/holidays/9', { ...holiday, start: '2027-04-20', end: '2027-04-20' })).body).toEqual({ error: 'Ngày lễ thuộc kỳ công đã chốt.' });
    expect((await sendJson('demo', 'DELETE', '/settings/holidays/99')).status).toBe(404);
  });

  const rule = { name: 'Thưởng chuyên cần', direction: 'add', unit: 'money', value: 200000, description: 'Đi đủ ngày', scope: 3, date: '2026-12-09' };
  it('adds a rule for one person, changes one from a later day and stops one from today', async () => {
    const created = await sendJson<View>('demo', 'POST', '/settings/rules', rule);
    expect(created.status).toBe(201);
    expect(created.body.rules.at(-1)).toMatchObject({ name: 'Thưởng chuyên cần', scope: 3, value: 200000 });
    expect((await sendJson<View>('demo', 'PATCH', '/settings/rules/2', { ...rule, name: 'Bảo hiểm', direction: 'subtract', unit: 'percent', value: 8, scope: 'fixed', date: '2026-12-14' }))
      .body.rules.find(item => item.id === 2)).toMatchObject({ value: 10.5 });
    expect(await rows('SELECT effective_date, value FROM pay_rule_versions WHERE rule_id = 2 ORDER BY effective_date')).toEqual([
      { effective_date: '2025-01-01', value: 10.5 }, { effective_date: '2026-12-14', value: 8 }]);
    const stopped = await sendJson<View>('demo', 'DELETE', '/settings/rules/2');
    expect(stopped.body.rules.map(item => item.id)).not.toContain(2);
    expect(await rows('SELECT effective_date, removed FROM pay_rule_versions WHERE rule_id = 2 ORDER BY effective_date')).toEqual([
      { effective_date: '2025-01-01', removed: 0 }, { effective_date: '2026-12-09', removed: 1 }]);
  });
  it.each([
    [{ scope: 999 }, INVALID], [{ unit: 'percent', value: 0 }, 'Nhập phần trăm lớn hơn 0 và tối đa 100.'], [{ value: -5 }, 'Nhập số tiền dương hợp lệ.'],
    [{ date: '2026-12-01' }, CONFIG_DATE], [{ name: '' }, 'Vui lòng nhập tên khoản.'],
  ])('refuses rule %j', async (over, error) => {
    expect((await sendJson('demo', 'POST', '/settings/rules', { ...rule, ...over })).body).toEqual({ error });
  });
  it('answers 404 for an unknown rule', async () => {
    expect((await sendJson('demo', 'DELETE', '/settings/rules/99')).status).toBe(404);
    expect((await sendJson('demo', 'PATCH', '/settings/rules/abc', rule)).status).toBe(404);
  });
});

describe('weekly patterns and "edit own shifts" (O2)', () => {
  it('R16 saves a pattern from a coming day', async () => {
    await sendJson('demo', 'PUT', '/settings/standing/3', { date: '2026-12-14', shifts: [2, 2, 2, 2, 2, null, null] });
    expect(await rows("SELECT shifts FROM standing_shifts WHERE employee_id = 3 AND effective_date = '2026-12-14'")).toEqual([{ shifts: '[2,2,2,2,2,null,null]' }]);
  });
  it.each([
    ['3', { date: '2026-12-08', shifts: [1, 1, 1, 1, 1, 1, 1] }, 'Chọn ngày áp dụng từ hôm nay trong kỳ đang mở.'],
    ['3', { date: '2026-12-14', shifts: [99, 1, 1, 1, 1, 1, 1] }, 'Ca mẫu chưa áp dụng vào ngày bắt đầu.'],
    ['3', { date: '2026-12-14', shifts: [1] }, INVALID],
    ['2', { date: '2026-12-14', shifts: [1, 1, 1, 1, 1, 1, 1] }, 'Không tìm thấy nhân viên này.'],
    ['999', { date: '2026-12-14', shifts: [1, 1, 1, 1, 1, 1, 1] }, 'Không tìm thấy nhân viên này.'],
  ])('refuses pattern for %s %j', async (id, body, error) => {
    expect((await sendJson('demo', 'PUT', '/settings/standing/' + id, body)).body).toEqual({ error });
  });
  it('turns "edit own shifts" on for a shift worker only', async () => {
    const { body } = await sendJson<View>('demo', 'PATCH', '/settings/own-shift/6', { canEditOwnShifts: true });
    expect(body.shiftPeople.find(item => item.id === 6)!.canEditOwnShifts).toBe(true);
    expect((await sendJson('demo', 'PATCH', '/settings/own-shift/2', { canEditOwnShifts: true })).status).toBe(404);
    expect((await sendJson('demo', 'PATCH', '/settings/own-shift/6', { canEditOwnShifts: 'yes' })).body).toEqual({ error: INVALID });
  });
});
