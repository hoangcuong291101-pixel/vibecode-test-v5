// LAYER 3 · services: automatic periods (SPEC "Kỳ công tự động", O5). The nightly cron and every read call closePeriods(),
// which is safe to run again: each step is claimed once per period key, snapshots are INSERT OR IGNORE.
import { analyze, personPeriod } from '../../core/pure/timesheet/attendance-calc';
import type { PersonPeriod } from '../../core/pure/timesheet/attendance-calc';
import { applyEdits, computePayLine, netPay, periodPeople } from "./pay-domain";
import type { PayLine } from "./pay-domain";
import { attendanceEditable, computedUpto, payrollEditable, payrollReady, periodLabel, periodOf, periodRange, periodState, periodTimes, planned, scheduled } from '../../core/pure/timesheet/schedule';
import type { PeriodState } from '../../core/pure/timesheet/schedule';
import type { Employee, World } from '../../core/pure/timesheet/types';
import { addDays, addMonths, datesBetween, diffDays, vnShort } from '../../core/pure/timesheet/dates';
import { RECORD_MESSAGES } from "./records.schema";
import { BusinessError } from '../../core/errors';
import {
  attendanceSnapshot, claimStep, closedFlags, listReports, payslipSnapshot, readAttendanceSnapshots, readPayEdits, readPayslips,
} from "./periods.repo";
import type { NewNotice } from "../timesheet-notifications/index";
import { loadWorld } from "../staff-accounts/index";
import { noticeStatements } from "../timesheet-notifications/index";
import type { SessionUser } from "../../core/timesheet-types";

// Milestones passed long ago (catch-up on the first read of old data) close quietly, without notices.
const NOTICE_DAYS = 2;
const LIST_SIZE = 4;
const recordsLink = (tab: 'attendance' | 'payroll', key: string) => '#/records?tab=' + tab + '&period=' + key;

async function closeAttendance(db: D1Database, world: World, key: string, now: string) {
  const people = periodPeople(world, key);
  const writes = people.flatMap(emp => {
    const line = computePayLine(world, emp, key);
    return [attendanceSnapshot(db, key, emp.id, personPeriod(world, emp, key)), ...(line ? [payslipSnapshot(db, key, emp.id, 'draft', line)] : [])];
  });
  if (writes.length) await db.batch(writes);
  if (!(await claimStep(db, key, 'attendance', now))) return;
  const t = periodTimes(key, world.settings.period);
  if (diffDays(t.attClose, world.today) > NOTICE_DAYS) return;
  const label = periodLabel(key, world.settings.period).toLowerCase();
  const notices: NewNotice[] = [{ to: null, kind: 'period', message: 'Đã chốt bảng công và tính lương ' + label + '. Hạn soát lương: hết ' + vnShort(addDays(t.payClose, -1)) + '.', link: recordsLink('payroll', key), at: now },
    ...people.filter(emp => emp.active).map(emp => ({ to: emp.id, kind: 'period' as const, message: 'Bảng lương ' + label + ' đã tính. Kiểm tra và báo sai trước ' + vnShort(t.payClose) + '.', link: recordsLink('payroll', key), at: now }))];
  await db.batch(noticeStatements(db, world.settings, notices));
}
async function closePayroll(db: D1Database, world: World, key: string, now: string) {
  const [drafts, edits] = await Promise.all([readPayslips(db, key, 'draft'), readPayEdits(db, key)]);
  const writes = [...drafts.values()].map(line => payslipSnapshot(db, key, line.employee, 'final', applyEdits(line, edits[line.employee])));
  if (writes.length) await db.batch(writes);
  if (!(await claimStep(db, key, 'payroll', now))) return;
  const t = periodTimes(key, world.settings.period);
  if (diffDays(t.payClose, world.today) > NOTICE_DAYS) return;
  const label = periodLabel(key, world.settings.period).toLowerCase();
  const notices: NewNotice[] = [{ to: null, kind: 'period', message: 'Đã chốt bảng lương ' + label + '.', link: recordsLink('payroll', key), at: now },
    ...[...drafts.keys()].map(id => ({ to: id, kind: 'period' as const, message: 'Bảng lương ' + label + ' đã chốt.', link: recordsLink('payroll', key), at: now }))];
  await db.batch(noticeStatements(db, world.settings, notices));
}
// Closes every listed period whose milestone has passed. Returns the world it used (reloaded when something closed).
export async function closePeriods(db: D1Database, now: string): Promise<World> {
  const today = now.slice(0, 10);
  let world = await loadWorld(db, today);
  const set = world.settings.period;
  const current = periodOf(today, set);
  let changed = false;
  const first = world.entries.reduce((min, row) => (row.date < min ? row.date : min), today);
  for (const key of [3, 2, 1].map(i => addMonths(current, -i)).filter(key => periodRange(key, set)[1] >= first)) {
    const state = periodState(key, set, today);
    if (state !== 'review' && state !== 'locked') continue;
    const flags = await closedFlags(db, key);
    if (!flags.attendance) { await closeAttendance(db, world, key, now); changed = true; }
    if (state === 'locked' && !flags.payroll) { await closePayroll(db, world, key, now); changed = true; }
  }
  if (changed) world = await loadWorld(db, today);
  return world;
}

/* ---- reading ---- */
export type PeriodInfo = {
  key: string; label: string; start: string; end: string; attClose: string; payClose: string; state: PeriodState; upto: string;
  attendanceEditable: boolean; payrollReady: boolean; payrollEditable: boolean; openReports: number;
};
function info(world: World, key: string, openReports = 0): PeriodInfo {
  const set = world.settings.period;
  const t = periodTimes(key, set);
  return { key, label: periodLabel(key, set), start: t.start, end: t.end, attClose: t.attClose, payClose: t.payClose, state: periodState(key, set, world.today),
    upto: computedUpto(key, set, world.today), attendanceEditable: attendanceEditable(key, set, world.today), payrollReady: payrollReady(key, set, world.today),
    payrollEditable: payrollEditable(key, set, world.today), openReports };
}
// The first day with data: the earliest clock entry (admin), or the employee's start day when later.
function firstDay(world: World, user: SessionUser): string {
  const first = world.entries.reduce((min, row) => (row.date < min ? row.date : min), world.today);
  const me = world.employees.find(emp => emp.id === user.employeeId);
  return me && me.startDate > first ? me.startDate : first;
}
const keysFor = (world: World, user: SessionUser) => {
  const set = world.settings.period;
  const first = firstDay(world, user);
  return Array.from({ length: LIST_SIZE }, (_, i) => addMonths(periodOf(world.today, set), -i)).filter(key => periodRange(key, set)[1] >= first);
};
export async function listPeriods(db: D1Database, now: string, user: SessionUser) {
  const world = await closePeriods(db, now);
  const reports = user.role === 'admin' ? await listReports(db, null, null) : [];
  return { periods: keysFor(world, user).map(key => info(world, key, reports.filter(row => row.period === key && row.status === 'open').length)) };
}
async function periodFor(db: D1Database, now: string, user: SessionUser, key: string) {
  const world = await closePeriods(db, now);
  if (!keysFor(world, user).includes(key)) throw new BusinessError(404, RECORD_MESSAGES.periodNotFound);
  return world;
}
const visible = (world: World, key: string, user: SessionUser) =>
  periodPeople(world, key).filter(emp => user.role === 'admin' || emp.id === user.employeeId);

export type AttendanceRow = { id: number; fullName: string; scheduleType: Employee['scheduleType'] } & PersonPeriod;
export async function readAttendance(db: D1Database, now: string, user: SessionUser, key: string) {
  const world = await periodFor(db, now, user, key);
  const period = info(world, key);
  const frozen = !period.attendanceEditable && period.state !== 'future' ? await readAttendanceSnapshots(db, key) : null;
  const people = frozen ? world.employees.filter(emp => frozen.has(emp.id) && (user.role === 'admin' || emp.id === user.employeeId)) : visible(world, key, user);
  const rows: AttendanceRow[] = people.map(emp => ({ id: emp.id, fullName: emp.fullName, scheduleType: emp.scheduleType, ...(frozen?.get(emp.id) ?? personPeriod(world, emp, key)) }));
  const reports = (await listReports(db, key, user.role === 'admin' ? null : user.employeeId)).filter(row => row.kind === 'attendance');
  return { period: info(world, key, reports.filter(row => row.status === 'open').length), rows, reports };
}

// One person's days: from the period start up to today (running) or the counted day, newest first; days with a plan or an entry.
export async function readAttendanceDays(db: D1Database, now: string, user: SessionUser, key: string, employeeId: number) {
  const world = await periodFor(db, now, user, key);
  const emp = visible(world, key, user).find(row => row.id === employeeId);
  if (!emp) throw new BusinessError(404, RECORD_MESSAGES.periodNotFound);
  const period = info(world, key);
  const last = period.state === 'running' ? world.today : period.upto;
  const days = datesBetween(period.start, last).reverse().flatMap(date => {
    const entry = world.entries.find(row => row.employee === emp.id && row.date === date) ?? null;
    const plan = scheduled(world, emp, date);
    if (!entry && !plan) return [];
    const a = entry ? analyze(world, entry, emp) : null;
    return [{ date, plan, entry: entry && { inAt: entry.inAt, outAt: entry.outAt, source: entry.source }, worked: a && !a.open ? a.worked : null,
      open: Boolean(a?.open), late: a?.late ?? 0, ot: a?.ot ?? 0, holiday: a?.holiday ?? 0,
      absent: !entry && planned(world, emp, date) !== null && plan?.kind !== 'leave' && plan?.kind !== 'holiday' && date < world.today }];
  });
  const sum = personPeriod(world, emp, key);
  return { period, person: { id: emp.id, fullName: emp.fullName, startDate: emp.startDate },
    summary: { workDays: sum.workDays, regular: sum.regular, ot: sum.ot, lates: sum.lates }, days };
}

/* ---- payroll ---- */
export type PayRow = PayLine & { net: number };
export async function payLines(db: D1Database, world: World, key: string): Promise<PayLine[]> {
  const state = periodState(key, world.settings.period, world.today);
  if (state === 'locked') return [...(await readPayslips(db, key, 'final')).values()];
  if (state !== 'review') return [];
  const [drafts, edits] = await Promise.all([readPayslips(db, key, 'draft'), readPayEdits(db, key)]);
  return [...drafts.values()].map(line => applyEdits(line, edits[line.employee]));
}
export async function readPayroll(db: D1Database, now: string, user: SessionUser, key: string) {
  const world = await periodFor(db, now, user, key);
  const lines = (await payLines(db, world, key)).filter(line => user.role === 'admin' || line.employee === user.employeeId);
  const reports = (await listReports(db, key, user.role === 'admin' ? null : user.employeeId)).filter(row => row.kind === 'payroll');
  return { period: info(world, key, reports.filter(row => row.status === 'open').length), lines: lines.map(line => ({ ...line, net: netPay(line) })), reports };
}

/* ---- CSV (admin) ---- */
const hours = (minutes: number) => Math.round(minutes / 6) / 10;
export async function attendanceCsv(db: D1Database, now: string, user: SessionUser, key: string) {
  const { rows } = await readAttendance(db, now, user, key);
  return { rows, columns: [
    { header: 'Nhân viên', value: (row: AttendanceRow) => row.fullName },
    { header: 'Loại lịch', value: (row: AttendanceRow) => (row.scheduleType === 'fixed' ? 'Hành chính' : 'Theo ca') },
    { header: 'Ngày công', value: (row: AttendanceRow) => row.workDays },
    { header: 'Giờ công', value: (row: AttendanceRow) => hours(row.regular) },
    { header: 'Giờ tăng ca', value: (row: AttendanceRow) => hours(row.ot) },
    { header: 'Giờ làm lễ', value: (row: AttendanceRow) => hours(row.holiday) },
    { header: 'Nghỉ có lương', value: (row: AttendanceRow) => row.paidLeave },
    { header: 'Nghỉ không lương', value: (row: AttendanceRow) => row.unpaidLeave },
    { header: 'Lượt trễ', value: (row: AttendanceRow) => row.lates },
    { header: 'Thiếu giờ ra', value: (row: AttendanceRow) => row.missing },
    { header: 'Ngày vắng', value: (row: AttendanceRow) => row.absent },
  ] };
}
export async function payrollCsv(db: D1Database, now: string, user: SessionUser, key: string) {
  const { period, lines } = await readPayroll(db, now, user, key);
  if (!period.payrollReady) throw new BusinessError(409, RECORD_MESSAGES.payrollNotReady);
  return { period, rows: lines, columns: [
    { header: 'Nhân viên', value: (row: PayRow) => row.name },
    { header: 'Lương cơ bản', value: (row: PayRow) => row.base },
    { header: 'Cộng/trừ', value: (row: PayRow) => row.net - row.base },
    { header: 'Thực nhận', value: (row: PayRow) => row.net },
  ] };
}
