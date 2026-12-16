import { describe, expect, it } from 'vitest';
import { advanceLimit, applyEdits, computePayLine, netPay } from '../index';
import { leaveDays, leaveLeft } from '../../leave-approval/index';
import { analyze, personPeriod } from '../../../core/pure/timesheet/attendance-calc';
import { datesBetween, dow } from '../../../core/pure/timesheet/dates';
import { fixedEmp, officeEntries, shiftEmp, world } from '../../../core/tests/support/world-support';

const NOV_WEEKDAYS = datesBetween('2026-11-01', '2026-11-30').filter(date => dow(date) < 5);
const entry = (date: string, inAt: string, outAt: string | null) => ({ date, inAt: date + 'T' + inAt, outAt: outAt && (outAt.includes('T') ? outAt : date + 'T' + outAt) });

describe('one entry (O3, "Tính công và lương")', () => {
  const w = world({ holidays: [{ id: 1, name: 'Lễ', start: '2026-12-24', end: '2026-12-24', paid: true }] });
  const [minh, lan] = w.employees;
  it.each([
    ['08:05', '17:00', { worked: 475, regular: 475, ot: 0, late: 0 }],
    ['08:12', '17:00', { worked: 468, regular: 468, ot: 0, late: 12 }],
    ['08:00', '17:20', { worked: 500, regular: 500, ot: 0, late: 0 }],
    ['08:00', '17:30', { worked: 510, regular: 480, ot: 30, late: 0 }],
    ['08:00', '17:45', { worked: 525, regular: 480, ot: 45, late: 0 }],
    ['07:00', '17:00', { worked: 540, regular: 480, ot: 60, late: 0 }],
  ])('office day %s–%s', (inAt, outAt, expected) => {
    expect(analyze(w, entry('2026-12-09', inAt, outAt), minh)).toEqual({ open: false, holiday: 0, ...expected });
  });
  it('R1 counts a day without schedule as overtime only from the minimum', () => {
    expect(analyze(w, entry('2026-12-12', '09:00', '11:00'), minh)).toEqual({ open: false, worked: 120, regular: 0, ot: 120, holiday: 0, late: 0 });
    expect(analyze(w, entry('2026-12-12', '09:00', '09:20'), minh)).toEqual({ open: false, worked: 20, regular: 20, ot: 0, holiday: 0, late: 0 });
  });
  it('pays extra time as normal hours when overtime is off', () => {
    const off = world();
    off.settings.overtime.enabled = false;
    expect(analyze(off, entry('2026-12-09', '08:00', '17:45'), minh)).toMatchObject({ regular: 525, ot: 0 });
  });
  it('keeps an open entry out of the totals but still flags lateness', () => {
    expect(analyze(w, entry('2026-12-09', '08:12', null), minh)).toEqual({ open: true, worked: 0, regular: 0, ot: 0, holiday: 0, late: 12 });
  });
  it('handles a night shift that ends the next day', () => {
    expect(analyze(w, entry('2026-12-13', '21:50', '2026-12-14T06:10'), lan)).toEqual({ open: false, worked: 500, regular: 500, ot: 0, holiday: 0, late: 0 });
    expect(analyze(w, entry('2026-12-13', '22:10', '2026-12-14T06:00'), lan)).toMatchObject({ late: 10 });
  });
  it('counts all hours of an office worker on a holiday as holiday hours; shift workers work as usual', () => {
    expect(analyze(w, entry('2026-12-24', '08:00', '12:00'), minh)).toEqual({ open: false, worked: 240, regular: 0, ot: 0, holiday: 240, late: 0 });
    expect(analyze(w, entry('2026-12-24', '07:00', '12:00'), lan)).toMatchObject({ regular: 300, holiday: 0 });
  });
  it('puts all holiday hours of an office worker into holiday without regular/ot split even when overtime is enabled', () => {
    expect(analyze(w, entry('2026-12-24', '07:00', '19:00'), minh)).toEqual({ open: false, worked: 720, regular: 0, ot: 0, holiday: 720, late: 0 });
  });
  it('handles an overnight shift crossing a holiday or effective pattern change by its start date', () => {
    const cross = world({
      holidays: [{ id: 1, name: 'Lễ', start: '2026-12-14', end: '2026-12-14', paid: true }],
      standing: [
        { employee: 3, date: '2025-01-01', shifts: [1, 1, 1, 1, 1, null, 3] },
        { employee: 3, date: '2026-12-14', shifts: [null, null, null, null, null, null, null] },
      ],
    });
    expect(analyze(cross, entry('2026-12-13', '22:00', '2026-12-14T06:00'), cross.employees[1])).toEqual({
      open: false, worked: 480, regular: 480, ot: 0, holiday: 0, late: 0,
    });
  });
});

describe('period totals and payslip (O4)', () => {
  const minhWorld = (dates = NOV_WEEKDAYS.filter(date => date !== '2026-11-20')) => world({ entries: officeEntries(2, dates) });
  it('R2 prorates a monthly salary: 12.000.000 đ × 20/21 days = 11.428.571 đ', () => {
    const w = minhWorld();
    const sum = personPeriod(w, w.employees[0], '2026-11');
    expect(sum).toMatchObject({ workDays: 20, plannedWorked: 20, standard: 21, absent: 1, regular: 9600, ot: 0, missing: 0 });
    const line = computePayLine(w, w.employees[0], '2026-11')!;
    expect(line).toMatchObject({ kind: 'monthly', base: 11428571, baseNote: '20/21 ngày công · 12.000.000 đ/tháng', items: [] });
  });
  it('pays paid leave and paid holidays in full, not unpaid leave', () => {
    const paid = minhWorld();
    paid.leaves = [{ id: 1, employee: 2, start: '2026-11-20', end: '2026-11-20', reason: '', status: 'paid', note: '', created: '' }];
    expect(computePayLine(paid, paid.employees[0], '2026-11')!.base).toBe(12000000);
    paid.leaves[0].status = 'unpaid';
    expect(personPeriod(paid, paid.employees[0], '2026-11')).toMatchObject({ unpaidLeave: 1, absent: 0 });
    expect(computePayLine(paid, paid.employees[0], '2026-11')!.base).toBe(11428571);
    const holiday = minhWorld(NOV_WEEKDAYS.filter(date => date !== '2026-11-02'));
    holiday.holidays = [{ id: 1, name: 'Lễ', start: '2026-11-02', end: '2026-11-02', paid: true }];
    expect(personPeriod(holiday, holiday.employees[0], '2026-11')).toMatchObject({ standard: 21, paidHoliday: 1, plannedWorked: 20 });
    expect(computePayLine(holiday, holiday.employees[0], '2026-11')!.base).toBe(12000000);
  });
  it('excludes unpaid holidays from standard days and paidHoliday', () => {
    const dates = NOV_WEEKDAYS.filter(date => date !== '2026-11-02');
    const w = minhWorld(dates);
    w.holidays = [{ id: 1, name: 'Nghỉ không lương', start: '2026-11-02', end: '2026-11-02', paid: false }];
    expect(personPeriod(w, w.employees[0], '2026-11')).toMatchObject({ standard: 20, paidHoliday: 0, plannedWorked: 20, absent: 0 });
    expect(computePayLine(w, w.employees[0], '2026-11')!.base).toBe(12000000);
  });
  it('handles hourly employee working on a holiday (shift vs fixed)', () => {
    const w = world({
      holidays: [{ id: 1, name: 'Lễ', start: '2026-11-02', end: '2026-11-02', paid: true }],
      employees: [
        fixedEmp({ rates: [{ date: '2025-01-01', kind: 'hourly', amount: 40000 }] }),
        shiftEmp({ rates: [{ date: '2025-01-01', kind: 'hourly', amount: 30000 }] }),
      ],
      entries: [
        { id: 1, employee: 2, date: '2026-11-02', inAt: '2026-11-02T08:00', outAt: '2026-11-02T12:00', source: 'employee', reason: '' },
        { id: 2, employee: 3, date: '2026-11-02', inAt: '2026-11-02T07:00', outAt: '2026-11-02T12:00', source: 'employee', reason: '' },
      ],
    });
    const fixedLine = computePayLine(w, w.employees[0], '2026-11')!;
    expect(fixedLine).toMatchObject({ kind: 'hourly', base: 0 });
    expect(fixedLine.items).toEqual([{ key: 'holiday', name: 'Làm ngày lễ', note: '4,0 giờ × 3 lương giờ', amount: 480000 }]);
    const shiftLine = computePayLine(w, w.employees[1], '2026-11')!;
    expect(shiftLine).toMatchObject({ kind: 'hourly', base: 150000, items: [] });
  });
  it('returns base 0 when standard workdays is 0', () => {
    const w = world({
      fixed: [{ date: '2025-01-01', days: [], start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00' }],
      entries: [{ id: 1, employee: 2, date: '2026-11-02', inAt: '2026-11-02T09:00', outAt: '2026-11-02T11:00', source: 'employee', reason: '' }],
    });
    const line = computePayLine(w, w.employees[0], '2026-11')!;
    expect(line).toMatchObject({ kind: 'monthly', base: 0, baseNote: '0/0 ngày công · 12.000.000 đ/tháng' });
    expect(line.items).toEqual([{ key: 'ot', name: 'Tăng ca', note: '2,0 giờ × 1,5 lương giờ', amount: 0 }]);
  });
  it('adds overtime by multiplier or amount, holiday work and late penalties', () => {
    const w = minhWorld(NOV_WEEKDAYS);
    w.entries[0].outAt = w.entries[0].date + 'T19:00';
    w.entries[1].inAt = w.entries[1].date + 'T08:20';
    w.entries[2].inAt = w.entries[2].date + 'T08:30';
    const items = () => computePayLine(w, w.employees[0], '2026-11')!.items;
    expect(items()).toEqual([
      { key: 'ot', name: 'Tăng ca', note: '2,0 giờ × 1,5 lương giờ', amount: 214286 },
      { key: 'late', name: 'Phạt đi muộn', note: '2 lần × 20.000 đ', amount: -40000 },
    ]);
    w.settings.overtime.mode = 'amount';
    w.settings.late.penalty = false;
    expect(items()).toEqual([{ key: 'ot', name: 'Tăng ca', note: '2,0 giờ × 40.000 đ', amount: 80000 }]);
    w.holidays = [{ id: 1, name: 'Lễ', start: NOV_WEEKDAYS[5], end: NOV_WEEKDAYS[5], paid: true }];
    expect(items().find(item => item.key === 'holiday')).toEqual({ key: 'holiday', name: 'Làm ngày lễ', note: '9,0 giờ × 3 lương giờ', amount: 2025000 });
  });
  it('applies rules by unit, scope and version, and deducts approved advances of the period', () => {
    const w = minhWorld();
    const rule = (id: number, unit: 'money' | 'perDay' | 'percent', value: number, direction: 'add' | 'subtract', scope: 'all' | 'fixed' | 'shift' | number) =>
      ({ id, versions: [{ date: '2025-01-01', name: 'K' + id, description: '', direction, unit, value, scope, removed: false }] });
    w.rules = [rule(1, 'money', 100000, 'add', 'all'), rule(2, 'perDay', 30000, 'add', 'fixed'), rule(3, 'percent', 10.5, 'subtract', 'fixed'),
      rule(4, 'money', 50000, 'add', 'shift'), rule(5, 'money', 70000, 'add', 3), rule(6, 'money', 90000, 'add', 'all')];
    w.rules[5].versions.push({ ...w.rules[5].versions[0], date: '2026-11-15', removed: true });
    w.advances = [{ id: 1, employee: 2, amount: 500000, reason: '', date: '2026-11-15', status: 'approved', note: '' },
      { id: 2, employee: 2, amount: 300000, reason: '', date: '2026-11-16', status: 'pending', note: '' },
      { id: 3, employee: 2, amount: 400000, reason: '', date: '2026-12-01', status: 'approved', note: '' }];
    const line = computePayLine(w, w.employees[0], '2026-11')!;
    expect(line.items.map(item => [item.key, item.note, item.amount])).toEqual([
      ['rule:1', '100.000 đ/tháng', 100000], ['rule:2', '20 ngày × 30.000 đ', 600000], ['rule:3', '10,5% lương cơ bản', -1200000], ['adv:1', '15/11/2026', -500000],
    ]);
    expect(netPay(line)).toBe(11428571 + 100000 + 600000 - 1200000 - 500000);
  });
  it('pays hourly staff by the rate of each day plus paid leave hours', () => {
    const w = world({ entries: [
      { id: 1, employee: 3, date: '2026-11-02', inAt: '2026-11-02T07:00', outAt: '2026-11-02T12:00', source: 'employee', reason: '' },
      { id: 2, employee: 3, date: '2026-11-23', inAt: '2026-11-23T07:00', outAt: '2026-11-23T12:00', source: 'employee', reason: '' },
    ] });
    w.employees[1] = shiftEmp({ rates: [{ date: '2025-01-01', kind: 'hourly', amount: 30000 }, { date: '2026-11-16', kind: 'hourly', amount: 35000 }] });
    expect(computePayLine(w, w.employees[1], '2026-11')).toMatchObject({ kind: 'hourly', base: 325000, baseNote: '10,0 giờ × 35.000 đ' });
    w.leaves = [{ id: 1, employee: 3, start: '2026-11-09', end: '2026-11-09', reason: '', status: 'paid', note: '', created: '' }];
    expect(computePayLine(w, w.employees[1], '2026-11')).toMatchObject({ base: 500000, baseNote: '10,0 giờ × 35.000 đ + 1 ngày phép' });
  });
  it('counts the running period up to yesterday and keeps open entries as missing', () => {
    const w = world({ entries: [
      { id: 1, employee: 2, date: '2026-12-08', inAt: '2026-12-08T08:00', outAt: null, source: 'employee', reason: '' },
      { id: 2, employee: 2, date: '2026-12-09', inAt: '2026-12-09T08:00', outAt: '2026-12-09T17:00', source: 'employee', reason: '' },
    ] });
    expect(personPeriod(w, w.employees[0], '2026-12')).toMatchObject({ workDays: 0, missing: 1, absent: 5 });
  });
  it('applies admin edits: changed, removed and extra items', () => {
    const line = { employee: 2, name: 'Minh', kind: 'monthly' as const, base: 1000000, baseNote: '', items: [
      { key: 'ot', name: 'Tăng ca', note: 'a', amount: 50000 }, { key: 'late', name: 'Phạt đi muộn', note: 'b', amount: -20000 }] };
    const edited = applyEdits(line, { over: { ot: { key: 'ot', amount: 100000, note: 'Sửa tay: thêm giờ', removed: false }, late: { key: 'late', amount: 0, note: '', removed: true } },
      manual: [{ id: 7, name: 'Thưởng', amount: 200000, note: 'Doanh số' }] });
    expect(edited.items).toEqual([
      { key: 'ot', name: 'Tăng ca', note: 'Sửa tay: thêm giờ', amount: 100000, edited: true },
      { key: 'm:7', name: 'Thưởng', note: 'Doanh số', amount: 200000, manual: true },
    ]);
    expect(netPay(edited)).toBe(1300000);
    expect(applyEdits(line, undefined)).toBe(line);
  });
});

describe('leave and advances (O6, O8)', () => {
  it('R3 counts leave days by schedule and the paid days left this year', () => {
    const w = world({ leaves: [
      { id: 1, employee: 2, start: '2026-11-20', end: '2026-11-20', reason: '', status: 'paid', note: '', created: '' },
      { id: 2, employee: 2, start: '2025-12-01', end: '2025-12-05', reason: '', status: 'paid', note: '', created: '' },
      { id: 3, employee: 2, start: '2026-10-01', end: '2026-10-02', reason: '', status: 'unpaid', note: '', created: '' },
    ] });
    expect(leaveDays(w, { employee: 2, start: '2026-12-17', end: '2026-12-18' })).toBe(2);
    expect(leaveDays(w, { employee: 2, start: '2026-12-18', end: '2026-12-21' })).toBe(2);
    expect(leaveDays(w, { employee: 2, start: '2026-12-19', end: '2026-12-20' })).toBe(0);
    expect(leaveLeft(w, 2)).toBe(11);
    expect(leaveLeft(w, 2, 1)).toBe(12);
  });
  it('limits an advance to a percent of the pay earned so far, minus open requests, rounded down to 1.000 đ', () => {
    const days = ['2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-07', '2026-12-08'];
    const w = world({ entries: days.map((date, i) => ({ id: i + 1, employee: 3, date, inAt: date + 'T07:00', outAt: date + 'T12:00', source: 'employee' as const, reason: '' })) });
    w.employees[1] = shiftEmp({ rates: [{ date: '2025-01-01', kind: 'hourly', amount: 35000 }] });
    w.advances = [{ id: 1, employee: 3, amount: 500000, reason: '', date: '2026-12-05', status: 'approved', note: '' },
      { id: 2, employee: 3, amount: 100000, reason: '', date: '2026-12-06', status: 'rejected', note: '' }];
    expect(advanceLimit(w, w.employees[1])).toEqual({ key: '2026-12', earned: 1050000, max: 525000, left: 25000, countLeft: 1 });
    w.employees[1] = shiftEmp({ rates: [{ date: '2025-01-01', kind: 'hourly', amount: 35185 }] });
    w.advances = [];
    expect(advanceLimit(w, w.employees[1])).toMatchObject({ earned: 1055550, max: 527000, left: 527000, countLeft: 2 });
  });
});
