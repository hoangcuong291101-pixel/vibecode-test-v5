// LAYER 4 · repositories: loads everything the pure calculations (common/domain) need, in one D1 batch.
// A shop has a handful of people, so reading the whole configuration per request stays cheap.
import { addDays } from '../../core/pure/timesheet/dates';
import type {
  Advance, Employee, Entry, FixedHours, Holiday, Leave, PayRule, RuleVersion, Settings, ShiftTemplate, StandingShift, TemplateVersion, World,
} from '../../core/pure/timesheet/types';

export const DEFAULT_SETTINGS: Settings = {
  types: { fixed: true, shift: true },
  typeDefaults: { fixed: { kind: 'monthly', amount: 8000000 }, shift: { kind: 'hourly', amount: 28000 } },
  late: { grace: 5, penalty: true, amount: 20000 },
  overtime: { enabled: true, minMinutes: 30, mode: 'multiplier', weekday: 1.5, holiday: 3, amount: 40000 },
  leave: { paidDays: 12 },
  advance: { enabled: true, percent: 50, perPeriod: 2 },
  period: { startDay: 1, attendanceAfter: 3, payrollAfter: 7 },
  notify: { clock: true, late: true, leave: true, advance: true, report: true, period: true },
};

type Row = Record<string, unknown>;
const str = (v: unknown) => (v == null ? '' : String(v));

export async function loadSettings(db: D1Database): Promise<Settings> {
  const { results } = await db.prepare('SELECT group_key, value FROM settings').all<{ group_key: string; value: string }>();
  const settings: Settings = structuredClone(DEFAULT_SETTINGS);
  for (const row of results) {
    if (row.group_key in settings) Object.assign(settings[row.group_key as keyof Settings], JSON.parse(row.value));
  }
  return settings;
}
export const settingStatement = <K extends keyof Settings>(db: D1Database, key: K, value: Settings[K]) =>
  db.prepare('INSERT INTO settings (group_key, value) VALUES (?, ?) ON CONFLICT(group_key) DO UPDATE SET value = excluded.value').bind(key, JSON.stringify(value));
export async function saveSetting<K extends keyof Settings>(db: D1Database, key: K, value: Settings[K]) {
  await settingStatement(db, key, value).run();
}

// Entries older than this window are not needed by any screen (at most four periods are listed).
const ENTRY_WINDOW_DAYS = 160;

export async function loadWorld(db: D1Database, today: string): Promise<World> {
  const from = addDays(today, -ENTRY_WINDOW_DAYS);
  const [emps, accounts, rates, templates, rules, fixed, dayHours, holidays, standing, roster, leaves, advances, entries] = await db.batch<Row>([
    db.prepare('SELECT * FROM employees ORDER BY id'),
    db.prepare("SELECT s.employee_id, u.username FROM users u JOIN staff_roles s ON s.user_id = u.id WHERE s.role = 'employee'"),
    db.prepare('SELECT employee_id, effective_date, kind, amount FROM employee_rates ORDER BY effective_date'),
    db.prepare('SELECT template_id, effective_date, name, start_time, end_time, tint, removed FROM shift_template_versions ORDER BY template_id, effective_date'),
    db.prepare('SELECT * FROM pay_rule_versions ORDER BY id'),
    db.prepare('SELECT * FROM fixed_hours ORDER BY effective_date'),
    db.prepare('SELECT work_date, start_time, end_time FROM day_hours'),
    db.prepare('SELECT * FROM holidays ORDER BY start_date'),
    db.prepare('SELECT employee_id, effective_date, shifts FROM standing_shifts ORDER BY effective_date'),
    db.prepare('SELECT d.work_date, e.template_id, e.employee_id FROM roster_days d LEFT JOIN roster_entries e ON e.roster_day_id = d.id ORDER BY e.id'),
    db.prepare('SELECT * FROM leave_requests ORDER BY id'),
    db.prepare('SELECT * FROM advances ORDER BY id'),
    db.prepare('SELECT * FROM time_entries WHERE work_date >= ? OR out_at IS NULL ORDER BY work_date, id').bind(from),
  ]);
  const usernames = new Map(accounts.results.map(row => [Number(row.employee_id), str(row.username)]));
  const employees: Employee[] = emps.results.map(row => ({
    id: Number(row.id), fullName: str(row.full_name), position: str(row.position), phone: str(row.phone), birthDate: str(row.birth_date),
    startDate: str(row.start_date), scheduleType: row.schedule_type as Employee['scheduleType'], active: row.active === 1,
    inactiveSince: row.inactive_since ? str(row.inactive_since) : null, canEditOwnShifts: row.can_edit_own_shifts === 1,
    rates: rates.results.filter(rate => rate.employee_id === row.id)
      .map(rate => ({ date: str(rate.effective_date), kind: rate.kind as 'hourly' | 'monthly', amount: Number(rate.amount) })),
    username: usernames.get(Number(row.id)) ?? null,
  }));
  const templateMap = new Map<number, ShiftTemplate>();
  for (const row of templates.results) {
    const id = Number(row.template_id);
    const item = templateMap.get(id) ?? { id, versions: [] };
    item.versions.push({ date: str(row.effective_date), name: str(row.name), start: str(row.start_time), end: str(row.end_time),
      tint: row.tint as TemplateVersion['tint'], removed: row.removed === 1 });
    templateMap.set(id, item);
  }
  const ruleMap = new Map<number, PayRule>();
  for (const row of rules.results) {
    const id = Number(row.rule_id);
    const item = ruleMap.get(id) ?? { id, versions: [] };
    item.versions.push({ date: str(row.effective_date), name: str(row.name), description: str(row.description), direction: row.direction as RuleVersion['direction'],
      unit: row.unit as RuleVersion['unit'], value: Number(row.value), scope: row.scope === 'employee' ? Number(row.employee_id) : (row.scope as RuleVersion['scope']),
      removed: row.removed === 1 });
    ruleMap.set(id, item);
  }
  const rosterMap: World['roster'] = {};
  for (const row of roster.results) {
    const day = (rosterMap[str(row.work_date)] ||= {});
    if (row.template_id != null) (day[Number(row.template_id)] ||= []).push(Number(row.employee_id));
  }
  return {
    today,
    settings: await loadSettings(db),
    employees,
    templates: [...templateMap.values()],
    rules: [...ruleMap.values()],
    fixed: fixed.results.map((row): FixedHours => ({ date: str(row.effective_date), days: str(row.days).split(',').filter(Boolean).map(Number),
      start: str(row.start_time), end: str(row.end_time), breakStart: str(row.break_start), breakEnd: str(row.break_end) })),
    dayHours: dayHours.results.map(row => ({ date: str(row.work_date), start: str(row.start_time), end: str(row.end_time) })),
    holidays: holidays.results.map((row): Holiday => ({ id: Number(row.id), name: str(row.name), start: str(row.start_date), end: str(row.end_date), paid: row.paid === 1 })),
    standing: standing.results.map((row): StandingShift => ({ employee: Number(row.employee_id), date: str(row.effective_date), shifts: JSON.parse(str(row.shifts)) })),
    roster: rosterMap,
    leaves: leaves.results.map((row): Leave => ({ id: Number(row.id), employee: Number(row.employee_id), start: str(row.start_date), end: str(row.end_date),
      reason: str(row.reason), status: row.status as Leave['status'], note: str(row.note), created: str(row.created_date) })),
    advances: advances.results.map((row): Advance => ({ id: Number(row.id), employee: Number(row.employee_id), amount: Number(row.amount), reason: str(row.reason),
      date: str(row.created_date), status: row.status as Advance['status'], note: str(row.note) })),
    entries: entries.results.map((row): Entry => ({ id: Number(row.id), employee: Number(row.employee_id), date: str(row.work_date), inAt: str(row.in_at),
      outAt: row.out_at ? str(row.out_at) : null, source: row.source as Entry['source'], reason: str(row.reason) })),
  };
}
