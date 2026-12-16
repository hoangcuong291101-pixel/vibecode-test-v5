// LAYER 3 · services: the employee sheet (#/people): profile, schedule, pay and account in one save (SPEC O1, O2, O4).
import { USERNAME_TAKEN } from '../../core/pure/timesheet/account-fields';
import { PEOPLE_MESSAGES, employeeSchema } from "./people.schema";
import { dateEditable, effective, periodOf, periodState, templatesOn } from '../../core/pure/timesheet/schedule';
import type { Employee, World } from '../../core/pure/timesheet/types';
import { BusinessError } from '../../core/errors';
import { parseInput } from "../../core/helpers/timesheet-input";
import { hashPassword } from '../../core/lib/password';
import { insertAccount, insertProfile, insertStaffRole, syncDisplayName, updateAccount, updateProfile, upsertPattern, upsertRate, usernameTaken } from "./people.repo";
import { loadWorld } from "./world.repo";

const NO_SHIFTS: (number | null)[] = [null, null, null, null, null, null, null];

// The rate and pattern shown today; a person who starts later shows their first one.
const rateOf = (emp: Employee, today: string) => effective(emp.rates, today) ?? emp.rates[0] ?? null;
function patternOf(world: World, id: number) {
  const rows = world.standing.filter(row => row.employee === id);
  return (effective(rows, world.today) ?? rows[0])?.shifts ?? NO_SHIFTS;
}
export function toPerson(world: World, emp: Employee) {
  return {
    id: emp.id, fullName: emp.fullName, position: emp.position, phone: emp.phone, birthDate: emp.birthDate, startDate: emp.startDate,
    scheduleType: emp.scheduleType, status: emp.active ? 'active' as const : 'inactive' as const, typeEnabled: world.settings.types[emp.scheduleType],
    canEditOwnShifts: emp.canEditOwnShifts, rate: rateOf(emp, world.today), username: emp.username,
    pattern: emp.scheduleType === 'shift' ? patternOf(world, emp.id) : NO_SHIFTS,
  };
}
const byTypeThenId = (a: Employee, b: Employee) => a.scheduleType.localeCompare(b.scheduleType) || a.id - b.id;

export async function listPeople(db: D1Database, today: string) {
  const world = await loadWorld(db, today);
  const fixed = effective(world.fixed, today);
  return {
    items: [...world.employees].sort(byTypeThenId).map(emp => toPerson(world, emp)),
    options: {
      types: world.settings.types, typeDefaults: world.settings.typeDefaults,
      fixed: fixed ? { days: fixed.days, start: fixed.start, end: fixed.end } : null,
      templates: templatesOn(world, today).map(({ id, name }) => ({ id, name })),
    },
  };
}

export async function savePerson(db: D1Database, today: string, raw: Record<string, unknown>, id: number | null) {
  const world = await loadWorld(db, today);
  const emp = id === null ? undefined : world.employees.find(row => row.id === id);
  if (id !== null && !emp) throw new BusinessError(404, PEOPLE_MESSAGES.notFound);
  const input = parseInput(employeeSchema({ today, hasAccount: Boolean(emp?.username) }), raw);
  const period = world.settings.period;

  if (input.status === 'active' && !world.settings.types[input.scheduleType]) throw new BusinessError(409, PEOPLE_MESSAGES.typeOff);
  if (emp?.active && input.status === 'inactive' && world.entries.some(entry => entry.employee === emp.id && !entry.outAt)) {
    throw new BusinessError(409, PEOPLE_MESSAGES.openEntry);
  }
  const old = emp && rateOf(emp, today);
  const rateChanged = !old || old.kind !== input.payKind || old.amount !== input.payRate;
  if (rateChanged && input.rateDate < input.startDate) throw new BusinessError(400, PEOPLE_MESSAGES.rateDate);
  // A rate can start in a period whose attendance is still open (its payslip is computed later).
  if (rateChanged && !['future', 'running', 'closing'].includes(periodState(periodOf(input.rateDate, period), period, today))) {
    throw new BusinessError(400, PEOPLE_MESSAGES.rateLocked);
  }
  const shift = input.scheduleType === 'shift';
  const original = emp ? patternOf(world, emp.id) : NO_SHIFTS;
  const patternChanged = shift && input.pattern.some((value, i) => value !== original[i]);
  if (patternChanged) {
    const date = input.patternDate;
    if (!date || date < today || date < input.startDate || !dateEditable(date, period, today)) throw new BusinessError(400, PEOPLE_MESSAGES.patternDate);
    const active = new Set(templatesOn(world, date).map(template => template.id));
    if (input.pattern.some(value => value !== null && !active.has(value))) throw new BusinessError(400, PEOPLE_MESSAGES.patternTemplate);
  }
  if (input.username && (await usernameTaken(db, input.username, emp?.id ?? null))) throw new BusinessError(409, USERNAME_TAKEN);

  const target = emp?.id ?? 'new';
  const profile = { fullName: input.fullName, position: input.position, phone: input.phone, birthDate: input.birthDate, startDate: input.startDate,
    scheduleType: input.scheduleType, active: input.status === 'active', canEditOwnShifts: shift && input.canEditOwnShifts };
  const password = input.password ? await hashPassword(input.password) : null;
  const statements = [emp ? updateProfile(db, emp.id, profile, today) : insertProfile(db, profile, today)];
  if (rateChanged) statements.push(upsertRate(db, target, { date: input.rateDate, kind: input.payKind, amount: input.payRate }));
  if (patternChanged) statements.push(upsertPattern(db, target, input.patternDate, input.pattern));
  if (emp?.username) statements.push(syncDisplayName(db, emp.id, profile.fullName));
  if (input.username && emp?.username) statements.push(...updateAccount(db, emp.id, input.username, password));
  else if (input.username && password) {
    statements.push(insertAccount(db, target, input.username, password, profile, new Date().toISOString()), insertStaffRole(db, target));
  }
  try {
    await db.batch(statements);
  } catch (error) {
    // Two saves raced for the same username: the UNIQUE index keeps one.
    if (String(error).includes('UNIQUE') && String(error).includes('username')) throw new BusinessError(409, USERNAME_TAKEN);
    throw error;
  }
  const after = await loadWorld(db, today);
  const saved = emp ? after.employees.find(row => row.id === emp.id)! : after.employees.reduce((a, b) => (b.id > a.id ? b : a));
  return toPerson(after, saved);
}
