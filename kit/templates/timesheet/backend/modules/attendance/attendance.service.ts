// LAYER 3 · services: today's clock board, clock in/out and typed times (SPEC O3, O7; features/clock-in-out.md).
import { ATTENDANCE_MESSAGES, clockSchema, timeEntrySchema } from "./attendance.schema";
import { analyze, personPeriod } from '../../core/pure/timesheet/attendance-calc';
import { leaveLeft } from "../leave-approval/index";
import { computedUpto, dateEditable, employeeIsActive, hasWork, periodLabel, periodOf, scheduled, windowOf } from '../../core/pure/timesheet/schedule';
import type { Employee, Entry, World } from '../../core/pure/timesheet/types';
import { datesFrom, dtMin, dtTime, isDate, weekStart } from '../../core/pure/timesheet/dates';
import { durText } from '../../core/pure/timesheet/format';
import { BusinessError } from '../../core/errors';
import { NO_ACCESS } from "../staff-auth/index";
import { parseInput } from "../../core/helpers/timesheet-input";
import { closeEntry, insertEntry, updateEntry } from "./attendance.repo";
import { loadWorld } from "../staff-accounts/index";
import type { NewNotice } from "../timesheet-notifications/index";
import { noticeStatements } from "../timesheet-notifications/index";
import type { SessionUser } from "../../core/timesheet-types";

const DAY = 1440;
const openEntry = (world: World, id: number) => world.entries.find(row => row.employee === id && !row.outAt);
const entryOn = (world: World, id: number, date: string) => world.entries.find(row => row.employee === id && row.date === date);

// One person on the board: the open entry (even from yesterday) or today's, the plan of that day, status words as in the sketch.
function personToday(world: World, emp: Employee, now: string) {
  const entry = openEntry(world, emp.id) ?? entryOn(world, emp.id, world.today) ?? null;
  const date = entry?.date ?? world.today;
  const plan = scheduled(world, emp, date);
  const late = entry ? analyze(world, entry, emp).late : 0;
  let status: string;
  if (entry) {
    const state = entry.outAt ? 'Đã ra ca' : 'Đang trong ca';
    status = state + (!hasWork(plan) ? ' · Ngoài lịch, tính tăng ca' : late ? ' · Trễ ' + late + ' phút' : ' · Đúng giờ');
  } else if (!hasWork(plan)) status = plan?.name ?? 'Ngày nghỉ';
  else status = dtMin(now) >= windowOf(plan, date)![1] ? 'Vắng' : 'Chưa chấm công';
  const group = entry ? (entry.outAt ? 'done' : 'working') : hasWork(plan) && status !== 'Vắng' ? 'waiting' : 'off';
  return {
    id: emp.id, fullName: emp.fullName, position: emp.position, scheduleType: emp.scheduleType, active: employeeIsActive(world, emp), date,
    group, status, plan, late,
    entry: entry ? { id: entry.id, date: entry.date, inAt: entry.inAt, outAt: entry.outAt, source: entry.source, reason: entry.reason } : null,
    overdue: !entry && hasWork(plan) && dtMin(now) > dtMin(date + 'T' + plan.start) + world.settings.late.grace,
    absent: status === 'Vắng',
    locked: !dateEditable(date, world.settings.period, world.today),
  };
}

export async function readClock(db: D1Database, now: string, user: SessionUser) {
  const world = await loadWorld(db, now.slice(0, 10));
  if (user.role === 'admin') {
    const people = world.employees.filter(emp => Boolean(openEntry(world, emp.id)) || employeeIsActive(world, emp));
    const rows = people.map(emp => personToday(world, emp, now));
    return { people: rows, scheduledToday: rows.filter(row => hasWork(row.plan)).length, types: world.settings.types };
  }
  const me = world.employees.find(emp => emp.id === user.employeeId)!;
  const key = periodOf(world.today, world.settings.period);
  const sum = personPeriod(world, me, key);
  return {
    me: personToday(world, me, now),
    week: datesFrom(weekStart(world.today), 7).map(date => ({ date, plan: scheduled(world, me, date) })),
    period: { key, label: periodLabel(key, world.settings.period), worked: sum.regular + sum.ot, ot: sum.ot, upto: computedUpto(key, world.settings.period, world.today) },
    leaveLeft: leaveLeft(world, me.id),
  };
}

// Who is being clocked: an employee only themselves; the admin anyone named in the body.
function target(world: World, user: SessionUser, raw: unknown) {
  const { employeeId } = parseInput(clockSchema, raw);
  if (user.role !== 'admin' && employeeId !== undefined && employeeId !== user.employeeId) throw new BusinessError(403, NO_ACCESS);
  const id = user.role === 'admin' ? employeeId : user.employeeId;
  const emp = world.employees.find(row => row.id === id);
  if (!emp) throw new BusinessError(404, ATTENDANCE_MESSAGES.notFound);
  if (!employeeIsActive(world, emp)) throw new BusinessError(409, ATTENDANCE_MESSAGES.inactive);
  return emp;
}

export async function clockIn(db: D1Database, now: string, user: SessionUser, raw: unknown) {
  const world = await loadWorld(db, now.slice(0, 10));
  const emp = target(world, user, raw);
  if (openEntry(world, emp.id)) throw new BusinessError(409, ATTENDANCE_MESSAGES.open);
  if (entryOn(world, emp.id, world.today)) throw new BusinessError(409, ATTENDANCE_MESSAGES.alreadyIn);
  const row = { employee: emp.id, date: world.today, inAt: now, outAt: null, source: user.role === 'admin' ? 'admin' : 'employee', reason: '' };
  const plan = scheduled(world, emp, world.today);
  const late = analyze(world, row, emp).late;
  const notices: NewNotice[] = [{ to: null, kind: 'clock', message: emp.fullName + ' đã vào ' + (hasWork(plan) ? plan.name : 'ca ngoài lịch') + ' lúc ' + dtTime(now) + '.', link: '#/', at: now }];
  if (late) notices.push({ to: null, kind: 'late', message: emp.fullName + ' vào ca muộn ' + late + ' phút.', link: '#/', at: now });
  try {
    await db.batch([insertEntry(db, row), ...noticeStatements(db, world.settings, notices)]);
  } catch (error) {
    // Two taps at once: the UNIQUE (person, day) index keeps one entry.
    if (String(error).includes('UNIQUE')) throw new BusinessError(409, ATTENDANCE_MESSAGES.alreadyIn);
    throw error;
  }
  return { late };
}

export async function clockOut(db: D1Database, now: string, user: SessionUser, raw: unknown) {
  const world = await loadWorld(db, now.slice(0, 10));
  const emp = target(world, user, raw);
  const entry = openEntry(world, emp.id);
  if (!entry) throw new BusinessError(409, ATTENDANCE_MESSAGES.notIn);
  if (!dateEditable(entry.date, world.settings.period, world.today)) throw new BusinessError(409, ATTENDANCE_MESSAGES.locked);
  if (dtMin(now) - dtMin(entry.inAt) > DAY) throw new BusinessError(409, ATTENDANCE_MESSAGES.over24);
  if (now <= entry.inAt) throw new BusinessError(409, ATTENDANCE_MESSAGES.outBeforeIn);
  const ot = analyze(world, { ...entry, outAt: now }, emp).ot;
  const message = emp.fullName + ' đã ra ca lúc ' + dtTime(now) + (ot ? ', tăng ca ' + durText(ot) : '') + '.';
  const [closed] = await db.batch([closeEntry(db, entry.id, now), ...noticeStatements(db, world.settings, [{ to: null, kind: 'clock', message, link: '#/', at: now }])]);
  if (!closed.meta.changes) throw new BusinessError(409, ATTENDANCE_MESSAGES.notIn);
  return { ot };
}

// Admin types the in/out times of one work day (new entry, or a change that needs a reason).
export async function saveTimes(db: D1Database, now: string, employeeId: number, date: string, raw: unknown) {
  const world = await loadWorld(db, now.slice(0, 10));
  const emp = world.employees.find(row => row.id === employeeId);
  if (!emp) throw new BusinessError(404, ATTENDANCE_MESSAGES.notFound);
  const input = parseInput(timeEntrySchema, raw);
  if (!isDate(date)) throw new BusinessError(400, ATTENDANCE_MESSAGES.addDate);
  if (!dateEditable(date, world.settings.period, world.today)) throw new BusinessError(409, ATTENDANCE_MESSAGES.locked);
  if (date > world.today || date < emp.startDate) throw new BusinessError(400, ATTENDANCE_MESSAGES.addDate);
  const inAt = date + 'T' + input.inTime;
  const outAt = input.outAt || null;
  if (inAt > now) throw new BusinessError(400, ATTENDANCE_MESSAGES.inFuture);
  if (outAt && (outAt <= inAt || outAt > now || dtMin(outAt) - dtMin(inAt) > DAY)) throw new BusinessError(400, ATTENDANCE_MESSAGES.outRule);
  const row = entryOn(world, emp.id, date);
  const overlaps = (other: Entry) => other.employee === emp.id && other.id !== row?.id && (!outAt || other.inAt < outAt) && (!other.outAt || inAt < other.outAt);
  if (world.entries.some(overlaps)) throw new BusinessError(409, ATTENDANCE_MESSAGES.overlap);
  if (row && !input.reason) throw new BusinessError(400, ATTENDANCE_MESSAGES.reason);
  await (row ? updateEntry(db, row.id, inAt, outAt, input.reason)
    : insertEntry(db, { employee: emp.id, date, inAt, outAt, source: 'manual', reason: input.reason })).run();
  return { ok: true };
}
