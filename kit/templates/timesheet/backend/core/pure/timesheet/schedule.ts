// Periods and schedules (SPEC "Kỳ công tự động", O2). Ported from sketch/data.js.
import { addDays, addMonths, datesBetween, dow, dtMin, lastDay, monthLabel, monthOf, pad } from "./dates";
import type { ActiveTemplate, Employee, FixedHours, Holiday, Leave, PayRule, RuleVersion, Settings, ShiftTemplate, World } from "./types";

/* ---- versioned settings ---- */
export function effective<T extends { date: string }>(versions: readonly T[], date: string): T | undefined {
  let best: T | undefined;
  for (const version of versions) if (version.date <= date && (!best || version.date > best.date)) best = version;
  return best;
}
export function templateOn(template: ShiftTemplate | undefined, date: string): ActiveTemplate | null {
  const version = template && effective(template.versions, date);
  return version && !version.removed ? { id: template.id, name: version.name, start: version.start, end: version.end, tint: version.tint } : null;
}
export const templatesOn = (world: World, date: string): ActiveTemplate[] =>
  world.templates.map(row => templateOn(row, date)).filter((row): row is ActiveTemplate => row !== null)
    .sort((a, b) => a.start.localeCompare(b.start) || a.id - b.id);
export function ruleOn(rule: PayRule, date: string): (RuleVersion & { id: number }) | null {
  const version = effective(rule.versions, date);
  return version && !version.removed ? { ...version, id: rule.id } : null;
}

/* ---- periods: key 'YYYY-MM' = month holding the last day ---- */
export type PeriodState = 'future' | 'running' | 'closing' | 'review' | 'locked';
type PeriodSettings = Settings['period'];
export const periodOf = (date: string, set: PeriodSettings): string =>
  set.startDay === 1 || +date.slice(8) < set.startDay ? monthOf(date) : addMonths(monthOf(date), 1);
export function periodRange(key: string, set: PeriodSettings): [string, string] {
  return set.startDay === 1 ? [key + '-01', lastDay(key)] : [addMonths(key, -1) + '-' + pad(set.startDay), key + '-' + pad(set.startDay - 1)];
}
export function periodTimes(key: string, set: PeriodSettings) {
  const [start, end] = periodRange(key, set);
  const attClose = addDays(end, set.attendanceAfter);
  return { start, end, attClose, payClose: addDays(attClose, set.payrollAfter) };
}
export function periodState(key: string, set: PeriodSettings, today: string): PeriodState {
  const t = periodTimes(key, set);
  if (today < t.start) return 'future';
  if (today <= t.end) return 'running';
  if (today < t.attClose) return 'closing';
  if (today < t.payClose) return 'review';
  return 'locked';
}
export const periodLabel = (key: string, set: PeriodSettings): string =>
  set.startDay === 1 ? monthLabel(key) : 'Kỳ ' + key.slice(5) + '/' + key.slice(0, 4);
export const attendanceEditable = (key: string, set: PeriodSettings, today: string): boolean =>
  ['running', 'closing'].includes(periodState(key, set, today));
export const payrollReady = (key: string, set: PeriodSettings, today: string): boolean =>
  ['review', 'locked'].includes(periodState(key, set, today));
export const payrollEditable = (key: string, set: PeriodSettings, today: string): boolean => periodState(key, set, today) === 'review';
// A day whose attendance is not closed yet: its period is future, running or closing.
export const dateEditable = (date: string, set: PeriodSettings, today: string): boolean =>
  ['future', 'running', 'closing'].includes(periodState(periodOf(date, set), set, today));
// Days are counted up to yesterday (the nightly job counts the day before).
export const computedUpto = (key: string, set: PeriodSettings, today: string): string => {
  const end = periodRange(key, set)[1];
  const yesterday = addDays(today, -1);
  return yesterday < end ? yesterday : end;
};
export const rangeTouchesLocked = (from: string, to: string, set: PeriodSettings, today: string): boolean =>
  datesBetween(from, to).some(date => !dateEditable(date, set, today));

/* ---- employees ---- */
export const typeEnabled = (world: World, type: string): boolean => world.settings.types[type as 'fixed' | 'shift'] === true;
export const employeeIsActive = (world: World, emp: Employee | undefined): emp is Employee =>
  Boolean(emp?.active && typeEnabled(world, emp.scheduleType));

/* ---- schedules ---- */
export type Plan =
  | { kind: 'shift'; tid: number; name: string; start: string; end: string; tint: ActiveTemplate['tint'] }
  | { kind: 'fixed'; name: string; start: string; end: string; breakStart: string; breakEnd: string; custom: boolean }
  | { kind: 'holiday'; name: string; paid: boolean };
export type Scheduled = Plan | { kind: 'leave'; name: string; leave: 'paid' | 'unpaid'; plan: Plan };

export const holidayOn = (holidays: readonly Holiday[], date: string): Holiday | undefined =>
  holidays.find(row => row.start <= date && row.end >= date);
export const leaveOn = (leaves: readonly Leave[], id: number, date: string): Leave | undefined =>
  leaves.find(row => row.employee === id && (row.status === 'paid' || row.status === 'unpaid') && row.start <= date && row.end >= date);

export function fixedHours(world: World, date: string): (FixedHours & { custom: boolean }) | null {
  const base = effective(world.fixed, date);
  const custom = world.dayHours.find(row => row.date === date);
  if (custom) return { ...(base ?? { date, days: [], breakStart: '', breakEnd: '' }), start: custom.start, end: custom.end, custom: true };
  return base?.days.includes(dow(date)) ? { ...base, custom: false } : null;
}
// Who works which shift on a date: the edited roster of that day, otherwise everyone's weekly pattern.
export function rosterRaw(world: World, date: string): Record<number, number[]> {
  const edited = world.roster[date];
  if (edited) return edited;
  const out: Record<number, number[]> = {};
  for (const emp of world.employees) {
    if (emp.scheduleType !== 'shift') continue;
    const pattern = effective(world.standing.filter(row => row.employee === emp.id), date);
    const id = pattern?.shifts[dow(date)];
    if (id) (out[id] ||= []).push(emp.id);
  }
  return out;
}
export const rosterIsEdited = (world: World, date: string): boolean => Boolean(world.roster[date]);

export function planned(world: World, emp: Employee | undefined, date: string): Plan | null {
  if (!emp || date < emp.startDate || (emp.inactiveSince && date >= emp.inactiveSince)) return null;
  if (emp.scheduleType === 'shift') {
    const raw = rosterRaw(world, date);
    const tid = Object.keys(raw).map(Number).find(id => raw[id].includes(emp.id));
    const template = tid ? templateOn(world.templates.find(row => row.id === tid), date) : null;
    return template ? { kind: 'shift', tid: template.id, name: template.name, start: template.start, end: template.end, tint: template.tint } : null;
  }
  const holiday = holidayOn(world.holidays, date);
  if (holiday) return { kind: 'holiday', name: holiday.name, paid: holiday.paid };
  const hours = fixedHours(world, date);
  return hours ? { kind: 'fixed', name: 'Hành chính', start: hours.start, end: hours.end, breakStart: hours.breakStart, breakEnd: hours.breakEnd, custom: hours.custom } : null;
}
export const hasWork = (plan: Plan | Scheduled | null): plan is Extract<Plan, { start: string }> =>
  plan !== null && (plan.kind === 'shift' || plan.kind === 'fixed');

export function scheduled(world: World, emp: Employee | undefined, date: string): Scheduled | null {
  const plan = planned(world, emp, date);
  const leave = emp && hasWork(plan) ? leaveOn(world.leaves, emp.id, date) : undefined;
  if (leave && plan) return { kind: 'leave', name: leave.status === 'paid' ? 'Nghỉ có lương' : 'Nghỉ không lương', leave: leave.status as 'paid' | 'unpaid', plan };
  return plan;
}
// Shift window in minutes; an end before the start is the next day.
export function windowOf(plan: Plan | null, date: string): [number, number] | null {
  if (!hasWork(plan)) return null;
  const start = dtMin(date + 'T' + plan.start);
  let end = dtMin(date + 'T' + plan.end);
  if (end <= start) end += 1440;
  return [start, end];
}
// Days with work in a range (leave days counted by schedule).
export const workDaysIn = (world: World, emp: Employee | undefined, from: string, to: string): number =>
  datesBetween(from, to).filter(date => hasWork(planned(world, emp, date))).length;

export function lateMinutes(world: World, entry: { date: string; inAt: string }, emp: Employee): number {
  if (emp.scheduleType === 'fixed' && holidayOn(world.holidays, entry.date)) return 0;
  const win = windowOf(planned(world, emp, entry.date), entry.date);
  const raw = win ? Math.max(0, dtMin(entry.inAt) - win[0]) : 0;
  return raw > world.settings.late.grace ? raw : 0;
}
