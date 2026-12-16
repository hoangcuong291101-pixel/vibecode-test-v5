import { describe, expect, it } from 'vitest';
import {
  computedUpto, dateEditable, employeeIsActive, periodLabel, periodOf, periodRange, periodState, periodTimes, planned, rosterRaw, scheduled, templatesOn, workDaysIn,
} from "../../../core/pure/timesheet/schedule";
import { fixedEmp, shiftEmp, world } from "../../../core/tests/support/world-support";

const S1 = { startDay: 1, attendanceAfter: 3, payrollAfter: 7 };
const S26 = { startDay: 26, attendanceAfter: 3, payrollAfter: 7 };
const S28 = { startDay: 28, attendanceAfter: 3, payrollAfter: 7 };

describe('periods (SPEC "Kỳ công tự động", O5)', () => {
  it('R1 uses calendar months when the start day is 1', () => {
    expect(periodOf('2026-12-09', S1)).toBe('2026-12');
    expect(periodRange('2026-12', S1)).toEqual(['2026-12-01', '2026-12-31']);
    expect(periodRange('2028-02', S1)).toEqual(['2028-02-01', '2028-02-29']);
    expect(periodLabel('2026-11', S1)).toBe('Tháng 11/2026');
  });
  it('computes the O5 example: edit attendance until 02/12, payroll on 03/12, review until 09/12, closed on 10/12', () => {
    expect(periodTimes('2026-11', S1)).toEqual({ start: '2026-11-01', end: '2026-11-30', attClose: '2026-12-03', payClose: '2026-12-10' });
    expect(['2026-10-31', '2026-11-01', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-09', '2026-12-10'].map(day => periodState('2026-11', S1, day)))
      .toEqual(['future', 'running', 'running', 'closing', 'closing', 'review', 'review', 'locked']);
  });
  it('runs periods across months when the start day is 26', () => {
    expect(periodOf('2026-12-25', S26)).toBe('2026-12');
    expect(periodOf('2026-12-26', S26)).toBe('2027-01');
    expect(periodRange('2027-01', S26)).toEqual(['2026-12-26', '2027-01-25']);
    expect(periodTimes('2027-01', S26)).toEqual({ start: '2026-12-26', end: '2027-01-25', attClose: '2027-01-28', payClose: '2027-02-04' });
    expect(periodLabel('2027-01', S26)).toBe('Kỳ 01/2027');
  });
  it('handles startDay = 28 across February in non-leap and leap years', () => {
    expect(periodRange('2026-02', S28)).toEqual(['2026-01-28', '2026-02-27']);
    expect(periodRange('2026-03', S28)).toEqual(['2026-02-28', '2026-03-27']);
    expect(periodTimes('2026-02', S28)).toEqual({ start: '2026-01-28', end: '2026-02-27', attClose: '2026-03-02', payClose: '2026-03-09' });
    expect(periodState('2026-02', S28, '2026-02-28')).toBe('closing');
    expect(periodState('2026-02', S28, '2026-03-02')).toBe('review');

    expect(periodOf('2028-02-29', S28)).toBe('2028-03');
    expect(periodRange('2028-02', S28)).toEqual(['2028-01-28', '2028-02-27']);
    expect(periodTimes('2028-02', S28)).toEqual({ start: '2028-01-28', end: '2028-02-27', attClose: '2028-03-01', payClose: '2028-03-08' });
    expect(periodState('2028-02', S28, '2028-02-29')).toBe('closing');
    expect(periodState('2028-02', S28, '2028-03-01')).toBe('review');
  });
  it('counts days up to yesterday and locks dates of closed periods', () => {
    expect(computedUpto('2026-12', S1, '2026-12-09')).toBe('2026-12-08');
    expect(computedUpto('2026-11', S1, '2026-12-09')).toBe('2026-11-30');
    expect(dateEditable('2026-11-30', S1, '2026-12-02')).toBe(true);
    expect(dateEditable('2026-11-30', S1, '2026-12-03')).toBe(false);
    expect(dateEditable('2026-12-01', S1, '2026-12-03')).toBe(true);
    expect(dateEditable('2027-01-15', S1, '2026-12-03')).toBe(true);
  });
});

describe('schedules (O2)', () => {
  it('R2 gives office hours on working days, own hours of a day and holidays', () => {
    const w = world({ dayHours: [{ date: '2026-12-12', start: '09:00', end: '12:00' }], holidays: [{ id: 1, name: 'Ngày thành lập quán', start: '2026-12-24', end: '2026-12-24', paid: true }] });
    const minh = w.employees[0];
    expect(planned(w, minh, '2026-12-09')).toEqual({ kind: 'fixed', name: 'Hành chính', start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00', custom: false });
    expect(planned(w, minh, '2026-12-13')).toBeNull();
    expect(planned(w, minh, '2026-12-12')).toMatchObject({ kind: 'fixed', start: '09:00', end: '12:00', custom: true });
    expect(planned(w, minh, '2026-12-24')).toEqual({ kind: 'holiday', name: 'Ngày thành lập quán', paid: true });
  });
  it('follows the weekly pattern unless the day was edited', () => {
    const w = world({ roster: { '2026-12-08': { 3: [3] }, '2026-12-10': { 1: [] } } });
    const lan = w.employees[1];
    expect(planned(w, lan, '2026-12-07')).toMatchObject({ kind: 'shift', tid: 1, start: '07:00', end: '12:00' });
    expect(planned(w, lan, '2026-12-13')).toMatchObject({ kind: 'shift', tid: 3, start: '22:00', end: '06:00' });
    expect(planned(w, lan, '2026-12-12')).toBeNull();
    expect(planned(w, lan, '2026-12-08')).toMatchObject({ tid: 3 });
    expect(planned(w, lan, '2026-12-10')).toBeNull();
    expect(rosterRaw(w, '2026-12-07')).toEqual({ 1: [3] });
  });
  it('uses the effective pattern on the start date of an overnight shift', () => {
    const w = world({
      standing: [
        { employee: 3, date: '2025-01-01', shifts: [1, 1, 1, 1, 1, null, 3] },
        { employee: 3, date: '2026-12-14', shifts: [null, null, null, null, null, null, null] },
      ],
    });
    const lan = w.employees[1];
    expect(planned(w, lan, '2026-12-13')).toMatchObject({ kind: 'shift', tid: 3, start: '22:00', end: '06:00' });
    expect(planned(w, lan, '2026-12-14')).toBeNull();
  });
  it('uses the template version of the date and drops removed templates', () => {
    const w = world();
    w.templates[0].versions.push({ date: '2026-12-10', name: 'Ca sáng', start: '06:00', end: '11:00', tint: 'amber', removed: false },
      { date: '2026-12-14', name: 'Ca sáng', start: '06:00', end: '11:00', tint: 'amber', removed: true });
    expect(templatesOn(w, '2026-12-09').map(t => t.start)).toEqual(['07:00', '22:00']);
    expect(planned(w, w.employees[1], '2026-12-10')).toMatchObject({ start: '06:00' });
    expect(planned(w, w.employees[1], '2026-12-14')).toBeNull();
  });
  it('has no schedule before the start date or from the day a profile stopped', () => {
    const w = world({ employees: [fixedEmp({ startDate: '2026-12-10' }), shiftEmp({ active: false, inactiveSince: '2026-12-08' })] });
    expect(planned(w, w.employees[0], '2026-12-09')).toBeNull();
    expect(planned(w, w.employees[0], '2026-12-10')).not.toBeNull();
    expect(planned(w, w.employees[1], '2026-12-07')).not.toBeNull();
    expect(planned(w, w.employees[1], '2026-12-08')).toBeNull();
  });
  it('takes approved leave out of the schedule, not pending or rejected leave', () => {
    const leave = (id: number, status: 'paid' | 'unpaid' | 'pending' | 'rejected', start: string) => ({ id, employee: 2, start, end: start, reason: 'x', status, note: '', created: '2026-12-01' });
    const w = world({ leaves: [leave(1, 'paid', '2026-12-10'), leave(2, 'unpaid', '2026-12-11'), leave(3, 'pending', '2026-12-14'), leave(4, 'rejected', '2026-12-15')] });
    const minh = w.employees[0];
    expect(scheduled(w, minh, '2026-12-10')).toMatchObject({ kind: 'leave', name: 'Nghỉ có lương', leave: 'paid' });
    expect(scheduled(w, minh, '2026-12-11')).toMatchObject({ kind: 'leave', name: 'Nghỉ không lương' });
    expect(scheduled(w, minh, '2026-12-14')).toMatchObject({ kind: 'fixed' });
    expect(scheduled(w, minh, '2026-12-15')).toMatchObject({ kind: 'fixed' });
    expect(workDaysIn(w, minh, '2026-12-11', '2026-12-14')).toBe(2);
  });
  it('treats profiles of a turned-off schedule type as inactive', () => {
    const w = world();
    w.settings.types.shift = false;
    expect(employeeIsActive(w, w.employees[0])).toBe(true);
    expect(employeeIsActive(w, w.employees[1])).toBe(false);
  });
});
