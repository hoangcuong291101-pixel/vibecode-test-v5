// LAYER 3 · services: Settings (SPEC "Cài đặt", O2, O4). Values that apply by date start today or later, inside a period still open.
import type { z } from 'zod';
import { deleteDayHours } from '../shift-schedule/index';
import { PEOPLE_MESSAGES } from "../staff-accounts/index";
import {
  SETTINGS_MESSAGES, advanceSettingsSchema, fixedSchema, holidaySchema, lateSchema, leaveSettingsSchema, notifySchema, overtimeSchema, ownShiftSchema,
  periodSettingsSchema, ruleSchema, standingSchema, templateSchema, typeDefaultSchema, typesSchema,
} from "../staff-accounts/index";
import { moneyField, numberIn } from '../../core/pure/timesheet/fields';
import { dateEditable, effective, employeeIsActive, ruleOn, templatesOn } from '../../core/pure/timesheet/schedule';
import type { Settings, World } from '../../core/pure/timesheet/types';
import { isDate } from '../../core/pure/timesheet/dates';
import { BusinessError } from '../../core/errors';
import { parseInput } from "../../core/helpers/timesheet-input";
import {
  deleteHoliday, deleteRuleVersionsFrom, insertHoliday, newRule, newTemplate, setOwnShifts, stopEmployees, updateHoliday, upsertFixed,
  upsertRuleVersion, upsertTemplateVersion,
} from "./settings.repo";
import { upsertPattern } from "../staff-accounts/index";
import { loadWorld, settingStatement } from "../staff-accounts/index";

const NOT_FOUND = () => new BusinessError(404, SETTINGS_MESSAGES.notFound);
const NO_PERSON = () => new BusinessError(404, PEOPLE_MESSAGES.notFound);

// Everything the settings screen shows, in one answer (also returned after each save).
export function settingsView(world: World) {
  const today = world.today;
  const fixed = effective(world.fixed, today);
  const shiftPeople = world.employees.filter(emp => emp.scheduleType === 'shift' && employeeIsActive(world, emp));
  const activeOf = (type: 'fixed' | 'shift') => world.employees.filter(emp => emp.scheduleType === type && emp.active).length;
  return {
    settings: world.settings,
    fixed: fixed ? { days: fixed.days, start: fixed.start, end: fixed.end, breakStart: fixed.breakStart, breakEnd: fixed.breakEnd } : null,
    dayHours: world.dayHours.filter(row => row.date >= today).sort((a, b) => a.date.localeCompare(b.date)),
    templates: templatesOn(world, today),
    holidays: [...world.holidays].sort((a, b) => a.start.localeCompare(b.start) || a.id - b.id),
    rules: world.rules.map(rule => ruleOn(rule, today)).filter(rule => rule !== null)
      .map(({ id, name, direction, unit, value, description, scope }) => ({ id, name, direction, unit, value, description, scope })),
    shiftPeople: shiftPeople.map(emp => {
      const rows = world.standing.filter(row => row.employee === emp.id);
      return { id: emp.id, fullName: emp.fullName, position: emp.position, canEditOwnShifts: emp.canEditOwnShifts,
        pattern: (effective(rows, today) ?? rows[0])?.shifts ?? [null, null, null, null, null, null, null] };
    }),
    // Names for "Áp dụng cho" of a pay rule.
    employees: world.employees.map(emp => ({ id: emp.id, fullName: emp.fullName })),
    counts: { fixed: activeOf('fixed'), shift: activeOf('shift') },
    pendingLeaves: world.leaves.filter(row => row.status === 'pending').length,
  };
}
export const readSettings = async (db: D1Database, today: string) => settingsView(await loadWorld(db, today));

async function commit(db: D1Database, today: string, statements: D1PreparedStatement[]) {
  await db.batch(statements);
  return readSettings(db, today);
}
// A dated change starts today or later, in a period whose attendance is still open.
function checkConfigDate(world: World, date: string, message: string = SETTINGS_MESSAGES.configDate, status: 400 | 409 = 400) {
  if (date < world.today || !dateEditable(date, world.settings.period, world.today)) throw new BusinessError(status, message);
}

/* ---- single-value groups ---- */
export async function saveTypes(db: D1Database, today: string, raw: unknown) {
  const { types } = parseInput(typesSchema, raw);
  const world = await loadWorld(db, today);
  const next = { fixed: types.includes('fixed'), shift: types.includes('shift') };
  const affected = world.employees.filter(emp => employeeIsActive(world, emp) && !next[emp.scheduleType]);
  if (affected.some(emp => world.entries.some(entry => entry.employee === emp.id && !entry.outAt))) throw new BusinessError(409, SETTINGS_MESSAGES.typesOpenEntry);
  const statements = [settingStatement(db, 'types', next)];
  // The trigger in 0002_sessions signs stopped people out.
  if (affected.length) statements.push(stopEmployees(db, affected.map(emp => emp.id), today));
  return commit(db, today, statements);
}
export async function saveTypeDefault(db: D1Database, today: string, type: string, raw: unknown) {
  if (type !== 'fixed' && type !== 'shift') throw NOT_FOUND();
  const value = parseInput(typeDefaultSchema, raw);
  const world = await loadWorld(db, today);
  return commit(db, today, [settingStatement(db, 'typeDefaults', { ...world.settings.typeDefaults, [type]: value })]);
}
export async function saveFixed(db: D1Database, today: string, raw: unknown) {
  return commit(db, today, [upsertFixed(db, today, parseInput(fixedSchema, raw))]);
}
// Amounts the admin is not using (penalty off, other overtime mode) keep their last value.
const keep = <T>(schema: z.ZodType<T>, value: unknown, old: T): T => { const checked = schema.safeParse(value); return checked.success ? checked.data : old; };
const SIMPLE: { [K in 'late' | 'overtime' | 'leave' | 'advance' | 'period' | 'notify']: (raw: unknown, old: Settings[K]) => Settings[K] } = {
  late: (raw, old) => { const value = parseInput(lateSchema, raw); return { grace: value.grace, penalty: value.penalty, amount: keep(moneyField('Số tiền'), value.amount, old.amount) }; },
  overtime: (raw, old) => {
    const value = parseInput(overtimeSchema, raw);
    return { enabled: value.enabled, minMinutes: value.minMinutes, mode: value.mode, holiday: value.holiday,
      weekday: keep(numberIn(1, 10, ''), value.weekday, old.weekday), amount: keep(moneyField('Số tiền'), value.amount, old.amount) };
  },
  leave: raw => parseInput(leaveSettingsSchema, raw),
  advance: raw => parseInput(advanceSettingsSchema, raw),
  period: raw => parseInput(periodSettingsSchema, raw),
  notify: raw => parseInput(notifySchema, raw),
};
export const isSimpleGroup = (group: string): group is keyof typeof SIMPLE => Object.hasOwn(SIMPLE, group);
export async function saveGroup(db: D1Database, today: string, group: keyof typeof SIMPLE, raw: unknown) {
  const world = await loadWorld(db, today);
  const value = (SIMPLE[group] as (raw: unknown, old: unknown) => Settings[typeof group])(raw, world.settings[group]);
  return commit(db, today, [settingStatement(db, group, value)]);
}
export async function removeDayHours(db: D1Database, today: string, date: string) {
  const world = await loadWorld(db, today);
  if (!isDate(date) || !world.dayHours.some(row => row.date === date)) throw NOT_FOUND();
  checkConfigDate(world, date, SETTINGS_MESSAGES.configDate, 409);
  return commit(db, today, [deleteDayHours(db, date)]);
}

/* ---- lists ---- */
export async function saveTemplate(db: D1Database, today: string, id: number | null, raw: unknown) {
  const world = await loadWorld(db, today);
  if (id !== null && !world.templates.some(row => row.id === id)) throw NOT_FOUND();
  const input = parseInput(templateSchema, raw);
  checkConfigDate(world, input.date);
  const row = { name: input.name, start: input.start, end: input.end, tint: input.tint };
  return commit(db, today, id === null ? [newTemplate(db), upsertTemplateVersion(db, 'new', input.date, row)] : [upsertTemplateVersion(db, id, input.date, row)]);
}

function holidayLocked(world: World, start: string) {
  return start < world.today && !dateEditable(start, world.settings.period, world.today);
}
export async function saveHoliday(db: D1Database, today: string, id: number | null, raw: unknown) {
  const world = await loadWorld(db, today);
  const old = id === null ? undefined : world.holidays.find(row => row.id === id);
  if (id !== null && !old) throw NOT_FOUND();
  if (old && holidayLocked(world, old.start)) throw new BusinessError(409, SETTINGS_MESSAGES.holidayDeleteLocked);
  const input = parseInput(holidaySchema, raw);
  if (holidayLocked(world, input.start)) throw new BusinessError(400, SETTINGS_MESSAGES.holidayLocked);
  if (world.holidays.some(row => row.id !== id && row.start <= input.end && input.start <= row.end)) throw new BusinessError(409, SETTINGS_MESSAGES.holidayOverlap);
  return commit(db, today, [old ? updateHoliday(db, old.id, input) : insertHoliday(db, input)]);
}
export async function removeHoliday(db: D1Database, today: string, id: number) {
  const world = await loadWorld(db, today);
  const old = world.holidays.find(row => row.id === id);
  if (!old) throw NOT_FOUND();
  if (holidayLocked(world, old.start)) throw new BusinessError(409, SETTINGS_MESSAGES.holidayDeleteLocked);
  return commit(db, today, [deleteHoliday(db, id)]);
}

export async function saveRule(db: D1Database, today: string, id: number | null, raw: unknown) {
  const world = await loadWorld(db, today);
  if (id !== null && !world.rules.some(row => row.id === id)) throw NOT_FOUND();
  const input = parseInput(ruleSchema, raw);
  if (typeof input.scope === 'number' && !world.employees.some(emp => emp.id === input.scope)) throw new BusinessError(400, 'Dữ liệu gửi lên không hợp lệ.');
  checkConfigDate(world, input.date);
  const row = { name: input.name, description: input.description, direction: input.direction, unit: input.unit, value: input.value, scope: input.scope };
  return commit(db, today, id === null ? [newRule(db), upsertRuleVersion(db, 'new', input.date, row)] : [upsertRuleVersion(db, id, input.date, row)]);
}
export async function stopRule(db: D1Database, today: string, id: number) {
  const world = await loadWorld(db, today);
  const rule = world.rules.find(row => row.id === id);
  const current = rule && ruleOn(rule, today);
  if (!rule || !current) throw NOT_FOUND();
  return commit(db, today, [deleteRuleVersionsFrom(db, id, today), upsertRuleVersion(db, id, today, current, true)]);
}

/* ---- shift workers ---- */
function shiftWorker(world: World, id: number) {
  const emp = world.employees.find(row => row.id === id);
  if (!emp || emp.scheduleType !== 'shift' || !employeeIsActive(world, emp)) throw NO_PERSON();
  return emp;
}
export async function saveStanding(db: D1Database, today: string, id: number, raw: unknown) {
  const world = await loadWorld(db, today);
  shiftWorker(world, id);
  const input = parseInput(standingSchema, raw);
  checkConfigDate(world, input.date, SETTINGS_MESSAGES.standingDate);
  const active = new Set(templatesOn(world, input.date).map(row => row.id));
  if (input.shifts.some(value => value !== null && !active.has(value))) throw new BusinessError(400, PEOPLE_MESSAGES.patternTemplate);
  return commit(db, today, [upsertPattern(db, id, input.date, input.shifts)]);
}
export async function saveOwnShift(db: D1Database, today: string, id: number, raw: unknown) {
  const world = await loadWorld(db, today);
  shiftWorker(world, id);
  return commit(db, today, [setOwnShifts(db, id, parseInput(ownShiftSchema, raw).canEditOwnShifts)]);
}
