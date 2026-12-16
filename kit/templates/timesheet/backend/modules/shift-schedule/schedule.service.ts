// LAYER 3 · services: the schedule (#/schedule, SPEC O2). Admin sees everyone of one type; an employee sees only themselves.
import { SCHEDULE_MESSAGES, dayHoursSchema, rosterChangeSchema } from "./schedule.schema";
import { SETTINGS_MESSAGES } from "../staff-accounts/index";
import { INVALID_DATA } from '../../core/pure/timesheet/fields';
import {
  dateEditable, effective, employeeIsActive, fixedHours, holidayOn, leaveOn, planned, rosterRaw, scheduled, templatesOn, lateMinutes,
} from '../../core/pure/timesheet/schedule';
import type { Employee, ScheduleType, World } from '../../core/pure/timesheet/types';
import { datesBetween, diffDays, dow, isDate } from '../../core/pure/timesheet/dates';
import { BusinessError } from '../../core/errors';
import { NO_ACCESS } from "../staff-auth/index";
import { parseInput } from "../../core/helpers/timesheet-input";
import { deleteDayHours, replaceRosterDay, upsertDayHours } from "./schedule.repo";
import { loadWorld } from "../staff-accounts/index";
import type { SessionUser } from "../../core/timesheet-types";

const MAX_DAYS = 42;
const openDay = (world: World, date: string) => date >= world.today && dateEditable(date, world.settings.period, world.today);
const entryOf = (world: World, id: number, date: string) => world.entries.find(entry => entry.employee === id && entry.date === date);

function viewer(world: World, user: SessionUser): Employee | null {
  if (user.role === 'admin') return null;
  const me = world.employees.find(emp => emp.id === user.employeeId);
  if (!employeeIsActive(world, me)) throw new BusinessError(403, NO_ACCESS);
  return me;
}
// An employee may change only their own place, from tomorrow, if the admin gave them the right.
function canEditRoster(world: World, me: Employee | null, date: string) {
  if (!openDay(world, date)) return false;
  return me === null || (me.scheduleType === 'shift' && me.canEditOwnShifts && date > world.today);
}

function dayView(world: World, type: ScheduleType, people: Employee[], me: Employee | null, date: string) {
  const ids = new Set(people.map(emp => emp.id));
  const plans = people.map(emp => ({ emp, plan: scheduled(world, emp, date) }));
  const off = plans.filter(({ plan }) => plan?.kind === 'leave').map(({ emp, plan }) => ({ id: emp.id, leave: plan!.kind === 'leave' ? plan!.leave : 'paid' }));
  const offIds = new Set(off.map(row => row.id));
  const working = plans.filter(({ plan }) => plan?.kind === 'fixed' || plan?.kind === 'shift').map(({ emp }) => emp.id);
  const raw = type === 'shift' ? rosterRaw(world, date) : {};
  const groups = type === 'shift' ? templatesOn(world, date).map(template => {
    // Everyone of the shift who is not on leave; an employee sees the count but only their own name.
    const all = (raw[template.id] ?? []).filter(id => world.employees.some(emp => emp.id === id && employeeIsActive(world, emp) && emp.scheduleType === 'shift')
      && planned(world, world.employees.find(emp => emp.id === id), date) && !leaveOn(world.leaves, id, date));
    return { template, people: all.filter(id => ids.has(id)), count: all.length };
  }) : [];
  const extra = people.filter(emp => !working.includes(emp.id) && !offIds.has(emp.id) && entryOf(world, emp.id, date)).map(emp => emp.id);
  const att: Record<number, { inAt: string; outAt: string | null; late: number }> = {};
  for (const emp of people) {
    const entry = entryOf(world, emp.id, date);
    if (entry) att[emp.id] = { inAt: entry.inAt, outAt: entry.outAt, late: lateMinutes(world, entry, emp) };
  }
  const holiday = holidayOn(world.holidays, date);
  const hours = fixedHours(world, date);
  const base = effective(world.fixed, date);
  const myLeaves = me ? world.leaves.filter(row => row.employee === me.id && row.start <= date && row.end >= date) : [];
  return {
    date,
    editable: type === 'fixed' ? me === null && openDay(world, date) && !holiday : canEditRoster(world, me, date),
    holiday: holiday ? { name: holiday.name, paid: holiday.paid } : null,
    hours: type === 'fixed' && hours ? { start: hours.start, end: hours.end, breakStart: hours.breakStart, breakEnd: hours.breakEnd, custom: hours.custom } : null,
    baseHours: base ? { start: base.start, end: base.end } : null,
    working: type === 'fixed' ? working : [],
    extra, off,
    pending: me ? [] : world.leaves.filter(row => row.status === 'pending' && row.start <= date && row.end >= date && ids.has(row.employee)).map(row => row.employee),
    groups, att,
    mine: me ? scheduled(world, me, date) : null,
    myLeaves: myLeaves.map(row => ({ status: row.status, reason: row.reason })),
    canLeave: Boolean(me) && openDay(world, date) && !myLeaves.some(row => row.status !== 'rejected' && row.status !== 'cancelled'),
  };
}

export async function readSchedule(db: D1Database, today: string, user: SessionUser, query: { type?: string; from?: string; to?: string }) {
  const { from = '', to = '' } = query;
  if (!isDate(from) || !isDate(to) || to < from || diffDays(from, to) >= MAX_DAYS) throw new BusinessError(400, INVALID_DATA);
  const world = await loadWorld(db, today);
  const me = viewer(world, user);
  let type: ScheduleType;
  if (me) type = me.scheduleType;
  else if (query.type === 'fixed' || query.type === 'shift') type = query.type;
  else throw new BusinessError(400, INVALID_DATA);
  const people = me ? [me] : world.employees.filter(emp => emp.scheduleType === type && employeeIsActive(world, emp));
  return {
    type, types: world.settings.types,
    people: people.map(emp => ({ id: emp.id, fullName: emp.fullName })),
    legend: templatesOn(world, from),
    days: datesBetween(from, to).map(date => dayView(world, type, people, me, date)),
  };
}

/* ---- own hours of one office day (admin) ---- */
async function officeDay(db: D1Database, today: string, date: string) {
  if (!isDate(date)) throw new BusinessError(404, SETTINGS_MESSAGES.notFound);
  const world = await loadWorld(db, today);
  if (!openDay(world, date)) throw new BusinessError(409, SCHEDULE_MESSAGES.dayLocked);
  if (holidayOn(world.holidays, date)) throw new BusinessError(409, SCHEDULE_MESSAGES.holiday);
  return world;
}
export async function saveDayHours(db: D1Database, today: string, date: string, raw: unknown) {
  const world = await officeDay(db, today, date);
  const { start, end } = parseInput(dayHoursSchema, raw);
  const base = effective(world.fixed, date);
  // The default hours of a working day need no own row.
  const isDefault = base?.days.includes(dow(date)) && base.start === start && base.end === end;
  await (isDefault ? deleteDayHours(db, date) : upsertDayHours(db, date, start, end)).run();
  return { ok: true };
}
export async function resetDayHours(db: D1Database, today: string, date: string) {
  await officeDay(db, today, date);
  await deleteDayHours(db, date).run();
  return { ok: true };
}

/* ---- people of one shift on one day ---- */
export async function changeRoster(db: D1Database, today: string, user: SessionUser, date: string, action: 'add' | 'remove', raw: unknown) {
  if (!isDate(date)) throw new BusinessError(404, SETTINGS_MESSAGES.notFound);
  const world = await loadWorld(db, today);
  const me = user.role === 'admin' ? null : world.employees.find(emp => emp.id === user.employeeId) ?? null;
  if (user.role !== 'admin' && !employeeIsActive(world, me ?? undefined)) throw new BusinessError(403, SCHEDULE_MESSAGES.noRight);
  if (!openDay(world, date)) throw new BusinessError(me ? 403 : 409, me ? SCHEDULE_MESSAGES.noRight : SCHEDULE_MESSAGES.dayLocked);
  const { templateId, employeeId } = parseInput(rosterChangeSchema, raw);
  if (me && (!canEditRoster(world, me, date) || employeeId !== me.id)) throw new BusinessError(403, SCHEDULE_MESSAGES.noRight);
  const target = world.employees.find(emp => emp.id === employeeId);
  if (!target || target.scheduleType !== 'shift' || !employeeIsActive(world, target)) throw new BusinessError(400, SCHEDULE_MESSAGES.notShift);
  if (!templatesOn(world, date).some(template => template.id === templateId)) throw new BusinessError(400, SCHEDULE_MESSAGES.templateOff);
  if (action === 'add' && leaveOn(world.leaves, employeeId, date)) throw new BusinessError(409, SCHEDULE_MESSAGES.onLeave);
  if (entryOf(world, employeeId, date)) throw new BusinessError(409, SCHEDULE_MESSAGES.clockedIn);
  const list: Record<number, number[]> = structuredClone(rosterRaw(world, date));
  if (action === 'add') {
    if (Object.values(list).some(people => people.includes(employeeId))) throw new BusinessError(409, SCHEDULE_MESSAGES.otherShift);
    (list[templateId] ||= []).push(employeeId);
  } else {
    if (!list[templateId]?.includes(employeeId)) throw new BusinessError(404, SCHEDULE_MESSAGES.notInShift);
    list[templateId] = list[templateId].filter(id => id !== employeeId);
  }
  await db.batch(replaceRosterDay(db, date, list));
  return { ok: true };
}
