import { env } from 'cloudflare:workers';
import { beforeEach, describe, expect, it } from 'vitest';
import { sendJson, jsonBody, request, resetDb, signIn } from "../../../core/tests/support/timesheet-helpers";

type Person = {
  id: number; fullName: string; position: string; phone: string; birthDate: string; startDate: string; scheduleType: 'fixed' | 'shift';
  status: 'active' | 'inactive'; typeEnabled: boolean; canEditOwnShifts: boolean; rate: { date: string; kind: string; amount: number } | null;
  username: string | null; pattern: (number | null)[];
};
type List = { items: Person[]; options: { types: { fixed: boolean; shift: boolean }; typeDefaults: Record<string, { kind: string; amount: number }>;
  fixed: { days: number[]; start: string; end: string } | null; templates: { id: number; name: string }[] } };
const NONE = [null, null, null, null, null, null, null];
const form = (over: Record<string, unknown> = {}) => ({
  fullName: 'Ngô Bảo Châu', position: 'Phục vụ', birthDate: '', phone: '', startDate: '2026-12-09', status: 'active', scheduleType: 'shift',
  canEditOwnShifts: false, payKind: 'hourly', payRate: 28000, rateDate: '2026-12-09', patternDate: '2026-12-09', pattern: NONE, username: '', password: '', ...over,
});
// The sheet sends the whole profile back: start from what the list returns.
async function edit(id: number, over: Record<string, unknown> = {}) {
  const person = (await sendJson<List>('demo', 'GET', '/people')).body.items.find(item => item.id === id)!;
  return sendJson<{ item: Person }>('demo', 'PATCH', '/people/' + id, form({
    fullName: person.fullName, position: person.position, birthDate: person.birthDate, phone: person.phone, startDate: person.startDate,
    status: person.status, scheduleType: person.scheduleType, canEditOwnShifts: person.canEditOwnShifts, payKind: person.rate?.kind,
    payRate: person.rate?.amount, rateDate: '2026-12-09', pattern: person.pattern, username: person.username ?? '', ...over,
  }));
}
const signsIn = async (username: string, password: string) =>
  (await request('/api/auth/sign-in', jsonBody('POST', { username, password }))).status === 200;
beforeEach(resetDb);

describe('people list (#/people)', () => {
  it('R1 lists fixed then shift profiles with rate, account and weekly pattern', async () => {
    const { status, body } = await sendJson<List>('demo', 'GET', '/people');
    expect(status).toBe(200);
    expect(body.items.map(item => item.fullName)).toEqual(['Trần Văn Minh', 'Phạm Thu Hà', 'Bùi Thanh Tùng', 'Nguyễn Thị Lan', 'Lê Hoài An', 'Đỗ Quang Huy', 'Vũ Ngọc Mai']);
    expect(body.items[0]).toEqual({ id: 2, fullName: 'Trần Văn Minh', position: 'Quản lý cửa hàng', phone: '0901234567', birthDate: '1995-10-02', startDate: '2025-03-01',
      scheduleType: 'fixed', status: 'active', typeEnabled: true, canEditOwnShifts: false, rate: { date: '2025-03-01', kind: 'monthly', amount: 12000000 }, username: 'minh', pattern: NONE });
    const lan = body.items.find(item => item.id === 3)!;
    expect(lan).toMatchObject({ username: 'lan', canEditOwnShifts: true, pattern: [1, 1, 1, 1, 1, 2, null], rate: { kind: 'hourly', amount: 30000 } });
    expect(body.items.find(item => item.id === 8)!.username).toBeNull();
    // An's rate today is the one from 01/12; the 15/12 raise is not yet in force.
    expect(body.items.find(item => item.id === 4)!.rate).toEqual({ date: '2026-12-01', kind: 'hourly', amount: 25000 });
  });
  it('sends what the sheet needs: enabled types, pay defaults, office hours and shift templates', async () => {
    const { options } = (await sendJson<List>('demo', 'GET', '/people')).body;
    expect(options.types).toEqual({ fixed: true, shift: true });
    expect(options.typeDefaults).toEqual({ fixed: { kind: 'monthly', amount: 8000000 }, shift: { kind: 'hourly', amount: 28000 } });
    expect(options.fixed).toMatchObject({ days: [0, 1, 2, 3, 4], start: '08:00', end: '17:00' });
    expect(options.templates.map(item => item.name)).toEqual(['Ca sáng', 'Ca chiều', 'Ca tối', 'Ca đêm']);
  });
  it('is for the admin only (O9: direct calls too)', async () => {
    expect(await sendJson('lan', 'GET', '/people')).toEqual({ status: 403, body: { error: 'Bạn không có quyền xem trang này.' } });
    expect((await sendJson('minh', 'POST', '/people', form())).status).toBe(403);
    expect((await sendJson('minh', 'PATCH', '/people/2', form())).status).toBe(403);
    expect((await sendJson(null, 'GET', '/people')).status).toBe(401);
    expect((await sendJson(null, 'POST', '/people', form())).status).toBe(401);
    expect((await sendJson(null, 'PATCH', '/people/2', form())).status).toBe(401);
  });
});

describe('create a profile (O1, O2, O4)', () => {
  it('R2 creates a profile only when both account boxes are empty', async () => {
    const { status, body } = await sendJson<{ item: Person }>('demo', 'POST', '/people', form({ fullName: '  Ngô Bảo Châu  ', phone: '0901 234 567' }));
    expect(status).toBe(201);
    expect(body.item).toMatchObject({ fullName: 'Ngô Bảo Châu', phone: '0901234567', username: null, status: 'active', rate: { date: '2026-12-09', kind: 'hourly', amount: 28000 } });
    expect((await sendJson<List>('demo', 'GET', '/people')).body.items).toHaveLength(8);
  });
  it('creates the account in the same save, normalising the username', async () => {
    const { body } = await sendJson<{ item: Person }>('demo', 'POST', '/people', form({ username: ' Chau_01 ', password: 'abc123' }));
    expect(body.item.username).toBe('chau_01');
    expect(await signsIn('chau_01', 'abc123')).toBe(true);
    const signed = await request('/api/auth/sign-in', jsonBody('POST', { username: 'chau_01', password: 'abc123' }));
    const me = await request('/api/auth/me', {}, signed.headers.get('set-cookie')!.split(';')[0]);
    expect(((await me.json()) as { user: { role: string; employeeId: number } }).user).toMatchObject({ role: 'employee', employeeId: body.item.id });
  });
  it.each([['lan'], ['LAN'], ['demo']])('refuses a username already taken (%s)', async username => {
    expect(await sendJson('demo', 'POST', '/people', form({ username, password: 'abc123' }))).toEqual({ status: 409, body: { error: 'Tên đăng nhập đã có người dùng' } });
    expect((await sendJson<List>('demo', 'GET', '/people')).body.items).toHaveLength(7);
  });
  it.each([
    [{ username: 'chau' }, 'Vui lòng nhập mật khẩu.'],
    [{ password: 'abc123' }, 'Vui lòng nhập tên đăng nhập.'],
    [{ username: 'ch', password: 'abc123' }, 'Tên đăng nhập cần ít nhất 3 ký tự.'],
    [{ username: 'chau', password: 'abc 123' }, 'Mật khẩu không được có khoảng trắng.'],
    [{ fullName: ' ' }, 'Vui lòng nhập họ tên.'],
    [{ birthDate: '2026-12-10' }, 'Ngày sinh không thể ở tương lai.'],
    [{ phone: '12ab' }, 'Số điện thoại không hợp lệ.'],
    [{ startDate: '' }, 'Vui lòng chọn ngày vào làm.'],
    [{ payRate: 0 }, 'Mức lương phải lớn hơn 0.'],
    [{ payRate: '28000' }, 'Mức lương không hợp lệ.'],
    [{ rateDate: '2026-12-01' }, 'Chọn ngày áp dụng từ ngày vào làm.'],
    [{ startDate: '2026-11-01', rateDate: '2026-11-01' }, 'Chọn ngày áp dụng sau kỳ công đã chốt gần nhất.'],
    [{ pattern: [1, null, null, null, null, null, null], patternDate: '2026-12-08' }, 'Chọn ngày trong kỳ mở, từ hôm nay và từ ngày vào làm.'],
    [{ startDate: '2026-12-20', rateDate: '2026-12-20', pattern: [1, null, null, null, null, null, null] }, 'Chọn ngày trong kỳ mở, từ hôm nay và từ ngày vào làm.'],
    [{ pattern: [99, null, null, null, null, null, null] }, 'Ca mẫu chưa áp dụng vào ngày bắt đầu.'],
    [{ pattern: [1] }, 'Dữ liệu gửi lên không hợp lệ.'],
    [{ scheduleType: 'part-time' }, 'Dữ liệu gửi lên không hợp lệ.'],
  ])('refuses %j', async (over, error) => {
    expect(await sendJson('demo', 'POST', '/people', form(over))).toEqual({ status: expect.any(Number), body: { error } });
    expect((await sendJson<List>('demo', 'GET', '/people')).body.items).toHaveLength(7);
  });
  it.each([[[]], ['x'], [null]])('refuses a body that is not an object (%j)', async body => {
    expect(await sendJson('demo', 'POST', '/people', body)).toEqual({ status: 400, body: { error: 'Dữ liệu gửi lên không hợp lệ.' } });
  });
  it('saves the weekly pattern from the chosen day and keeps "edit own shifts" only for shift profiles', async () => {
    const shift = await sendJson<{ item: Person }>('demo', 'POST', '/people', form({ canEditOwnShifts: true, pattern: [1, 2, null, null, 4, 3, null], patternDate: '2026-12-09' }));
    expect(shift.body.item).toMatchObject({ canEditOwnShifts: true, pattern: [1, 2, null, null, 4, 3, null] });
    const fixed = await sendJson<{ item: Person }>('demo', 'POST', '/people', form({ scheduleType: 'fixed', payKind: 'monthly', payRate: 8000000, canEditOwnShifts: true, pattern: [1, 1, 1, 1, 1, 1, 1] }));
    expect(fixed.body.item).toMatchObject({ canEditOwnShifts: false, pattern: NONE });
  });
  it('cannot start active in a schedule type that is turned off', async () => {
    await env.DB.prepare("UPDATE settings SET value = '{\"fixed\":true,\"shift\":false}' WHERE group_key = 'types'").run();
    expect((await sendJson('demo', 'POST', '/people', form())).body).toEqual({ error: 'Bật loại lịch này trước khi bật hoạt động.' });
    expect((await sendJson<{ item: Person }>('demo', 'POST', '/people', form({ status: 'inactive' }))).body.item).toMatchObject({ status: 'inactive', typeEnabled: false });
  });
});

describe('edit a profile (O1, O4)', () => {
  it('R3 keeps the current password when the box is empty', async () => {
    const lan = await signIn('lan');
    const { status, body } = await edit(3, { position: 'Trưởng ca' });
    expect(status).toBe(200);
    expect(body.item).toMatchObject({ position: 'Trưởng ca', username: 'lan' });
    expect((await request('/api/auth/me', {}, lan)).status).toBe(200);
    expect(await signsIn('lan', 'demo123')).toBe(true);
  });
  it('sets a new password and signs the person out everywhere', async () => {
    const lan = await signIn('lan');
    expect((await edit(3, { password: 'newpass1' })).status).toBe(200);
    expect((await request('/api/auth/me', {}, lan)).status).toBe(401);
    expect(await signsIn('lan', 'demo123')).toBe(false);
    expect(await signsIn('lan', 'newpass1')).toBe(true);
  });
  it('renames the account and gives one later to a profile without it', async () => {
    expect((await edit(3, { username: 'Lan.Nguyen' })).body.item.username).toBe('lan.nguyen');
    expect(await signsIn('lan.nguyen', 'demo123')).toBe(true);
    expect((await edit(8, { username: 'tung', password: 'abc123' })).body.item.username).toBe('tung');
    expect(await signsIn('tung', 'abc123')).toBe(true);
    expect((await edit(8, { username: 'minh', password: 'abc123' })).body).toEqual({ error: 'Tên đăng nhập đã có người dùng' });
  });
  it('needs the username of an existing account; the password may stay empty', async () => {
    expect((await edit(3, { username: '' })).body).toEqual({ error: 'Vui lòng nhập tên đăng nhập.' });
    expect((await edit(3, { password: 'abc' })).body).toEqual({ error: 'Mật khẩu cần ít nhất 6 ký tự.' });
  });
  it('adds a pay rate from a day in an open period and keeps the old one before it', async () => {
    expect((await edit(2, { payRate: 13000000, rateDate: '2026-12-01' })).body.item.rate).toEqual({ date: '2026-12-01', kind: 'monthly', amount: 13000000 });
    const rows = await env.DB.prepare('SELECT effective_date, amount FROM employee_rates WHERE employee_id = 2 ORDER BY effective_date').all();
    expect(rows.results).toEqual([{ effective_date: '2025-03-01', amount: 12000000 }, { effective_date: '2026-12-01', amount: 13000000 }]);
    // The same day again replaces that row.
    await edit(2, { payRate: 12500000, rateDate: '2026-12-01' });
    expect((await env.DB.prepare('SELECT count(*) AS n FROM employee_rates WHERE employee_id = 2').first())!.n).toBe(2);
  });
  it('refuses a new rate dated in a period whose attendance is closed, but accepts an unchanged rate', async () => {
    expect((await edit(2, { payRate: 13000000, rateDate: '2026-11-30' })).body).toEqual({ error: 'Chọn ngày áp dụng sau kỳ công đã chốt gần nhất.' });
    expect((await edit(2, { payRate: 13000000, rateDate: '2025-02-01' })).body).toEqual({ error: 'Chọn ngày áp dụng từ ngày vào làm.' });
    expect((await edit(2, { rateDate: '2026-10-01' })).status).toBe(200);
  });
  it('changes the weekly pattern from a later day only', async () => {
    const { body } = await edit(3, { pattern: [2, 2, 2, 2, 2, null, null], patternDate: '2026-12-14' });
    expect(body.item.pattern).toEqual([1, 1, 1, 1, 1, 2, null]);
    const rows = await env.DB.prepare('SELECT effective_date, shifts FROM standing_shifts WHERE employee_id = 3 ORDER BY effective_date').all();
    expect(rows.results).toEqual([{ effective_date: '2026-01-01', shifts: '[1,1,1,1,1,2,null]' }, { effective_date: '2026-12-14', shifts: '[2,2,2,2,2,null,null]' }]);
    expect((await edit(3, { pattern: [2, 2, 2, 2, 2, null, null], patternDate: '2026-11-30' })).body).toEqual({ error: 'Chọn ngày trong kỳ mở, từ hôm nay và từ ngày vào làm.' });
  });
  it('blocks stopping a person who is still clocked in', async () => {
    expect((await edit(5, { status: 'inactive' })).body).toEqual({ error: 'Bổ sung giờ ra trước khi ngừng hoạt động.' });
  });
  it('stops a person: no more sign-in, sessions revoked, then reactivates', async () => {
    const huy = await signIn('huy');
    const { body } = await edit(6, { status: 'inactive' });
    expect(body.item.status).toBe('inactive');
    expect((await env.DB.prepare('SELECT inactive_since FROM employees WHERE id = 6').first())!.inactive_since).toBe('2026-12-09');
    expect((await request('/api/auth/me', {}, huy)).status).toBe(401);
    expect(await signsIn('huy', 'demo123')).toBe(false);
    expect((await edit(6, { status: 'active' })).body.item.status).toBe('active');
    expect((await env.DB.prepare('SELECT inactive_since FROM employees WHERE id = 6').first())!.inactive_since).toBeNull();
    expect(await signsIn('huy', 'demo123')).toBe(true);
  });
  it('cannot reactivate while the schedule type is off', async () => {
    await env.DB.prepare("UPDATE settings SET value = '{\"fixed\":false,\"shift\":true}' WHERE group_key = 'types'").run();
    await env.DB.prepare('UPDATE employees SET active = 0 WHERE id = 8').run();
    const tung = (await sendJson<List>('demo', 'GET', '/people')).body.items.find(item => item.id === 8)!;
    expect(tung).toMatchObject({ status: 'inactive', typeEnabled: false });
    expect((await edit(8, { status: 'active' })).body).toEqual({ error: 'Bật loại lịch này trước khi bật hoạt động.' });
  });
  it.each(['999', 'abc', '0', '1'])('answers 404 for profile %s', async id => {
    expect(await sendJson('demo', 'PATCH', '/people/' + id, form())).toEqual({ status: 404, body: { error: 'Không tìm thấy nhân viên này.' } });
  });
});
