// Small hand-made data for the pure calculation tests. Today 2026-12-09 (Wednesday), period settings S = 1, +3, +7.
import type { Employee, World } from '../../../contract';

export const fixedEmp = (over: Partial<Employee> = {}): Employee => ({
  id: 2, fullName: 'Trần Văn Minh', position: '', phone: '', birthDate: '', startDate: '2025-01-01', scheduleType: 'fixed', active: true,
  inactiveSince: null, canEditOwnShifts: false, rates: [{ date: '2025-01-01', kind: 'monthly', amount: 12000000 }], username: 'minh', ...over,
});
export const shiftEmp = (over: Partial<Employee> = {}): Employee => ({
  id: 3, fullName: 'Nguyễn Thị Lan', position: '', phone: '', birthDate: '', startDate: '2025-01-01', scheduleType: 'shift', active: true,
  inactiveSince: null, canEditOwnShifts: true, rates: [{ date: '2025-01-01', kind: 'hourly', amount: 30000 }], username: 'lan', ...over,
});
export function world(over: Partial<World> = {}): World {
  return {
    today: '2026-12-09',
    settings: {
      types: { fixed: true, shift: true },
      typeDefaults: { fixed: { kind: 'monthly', amount: 8000000 }, shift: { kind: 'hourly', amount: 28000 } },
      late: { grace: 5, penalty: true, amount: 20000 },
      overtime: { enabled: true, minMinutes: 30, mode: 'multiplier', weekday: 1.5, holiday: 3, amount: 40000 },
      leave: { paidDays: 12 },
      advance: { enabled: true, percent: 50, perPeriod: 2 },
      period: { startDay: 1, attendanceAfter: 3, payrollAfter: 7 },
      notify: { clock: true, late: true, leave: true, advance: true, report: true, period: true },
    },
    employees: [fixedEmp(), shiftEmp()],
    templates: [
      { id: 1, versions: [{ date: '2025-01-01', name: 'Ca sáng', start: '07:00', end: '12:00', tint: 'amber', removed: false }] },
      { id: 3, versions: [{ date: '2025-01-01', name: 'Ca đêm', start: '22:00', end: '06:00', tint: 'rose', removed: false }] },
    ],
    rules: [],
    fixed: [{ date: '2025-01-01', days: [0, 1, 2, 3, 4], start: '08:00', end: '17:00', breakStart: '12:00', breakEnd: '13:00' }],
    dayHours: [],
    holidays: [],
    standing: [{ employee: 3, date: '2025-01-01', shifts: [1, 1, 1, 1, 1, null, 3] }],
    roster: {},
    leaves: [],
    advances: [],
    entries: [],
    ...over,
  };
}
// Entries for every scheduled weekday of a month for the fixed employee, 08:00–17:00.
export function officeEntries(employee: number, dates: string[]) {
  return dates.map((date, i) => ({ id: i + 1, employee, date, inAt: date + 'T08:00', outAt: date + 'T17:00', source: 'employee' as const, reason: '' }));
}
