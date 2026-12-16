// LAYER 4 · repositories: settings lists (office hours, own day hours, templates, holidays, pay rules, patterns).
import type { FixedHours, RuleVersion, TemplateVersion } from '../../core/pure/timesheet/types';

export const upsertFixed = (db: D1Database, date: string, row: Omit<FixedHours, 'date'>) =>
  db.prepare(`INSERT INTO fixed_hours (effective_date, days, start_time, end_time, break_start, break_end) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT (effective_date) DO UPDATE SET days = excluded.days, start_time = excluded.start_time, end_time = excluded.end_time,
    break_start = excluded.break_start, break_end = excluded.break_end`).bind(date, row.days.join(','), row.start, row.end, row.breakStart, row.breakEnd);

// New list items get their id inside the batch: the newest row of the parent table.
export const newTemplate = (db: D1Database) => db.prepare('INSERT INTO shift_templates DEFAULT VALUES');
export function upsertTemplateVersion(db: D1Database, id: number | 'new', date: string, row: Omit<TemplateVersion, 'date' | 'removed'>) {
  const templateId = id === 'new' ? '(SELECT max(id) FROM shift_templates)' : '?'; // sql-safe: fixed subquery or a bound placeholder
  return db.prepare(`INSERT INTO shift_template_versions (template_id, effective_date, name, start_time, end_time, tint, removed)
    VALUES (` + templateId + `, ?, ?, ?, ?, ?, 0)
    ON CONFLICT (template_id, effective_date) DO UPDATE SET name = excluded.name, start_time = excluded.start_time, end_time = excluded.end_time,
    tint = excluded.tint, removed = 0`).bind(...(id === 'new' ? [] : [id]), date, row.name, row.start, row.end, row.tint);
}

export const insertHoliday = (db: D1Database, row: { name: string; start: string; end: string; paid: boolean }) =>
  db.prepare('INSERT INTO holidays (name, start_date, end_date, paid) VALUES (?, ?, ?, ?)').bind(row.name, row.start, row.end, row.paid ? 1 : 0);
export const updateHoliday = (db: D1Database, id: number, row: { name: string; start: string; end: string; paid: boolean }) =>
  db.prepare('UPDATE holidays SET name = ?, start_date = ?, end_date = ?, paid = ? WHERE id = ?').bind(row.name, row.start, row.end, row.paid ? 1 : 0, id);
export const deleteHoliday = (db: D1Database, id: number) => db.prepare('DELETE FROM holidays WHERE id = ?').bind(id);

export const newRule = (db: D1Database) => db.prepare('INSERT INTO pay_rules DEFAULT VALUES');
type RuleRow = Omit<RuleVersion, 'date' | 'removed'>;
export function upsertRuleVersion(db: D1Database, id: number | 'new', date: string, row: RuleRow, removed = false) {
  const employee = typeof row.scope === 'number' ? row.scope : null;
  const ruleId = id === 'new' ? '(SELECT max(id) FROM pay_rules)' : '?'; // sql-safe: fixed subquery or a bound placeholder
  return db.prepare(`INSERT INTO pay_rule_versions (rule_id, effective_date, name, description, direction, unit, value, scope, employee_id, removed)
    VALUES (` + ruleId + `, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT (rule_id, effective_date) DO UPDATE SET name = excluded.name, description = excluded.description, direction = excluded.direction,
    unit = excluded.unit, value = excluded.value, scope = excluded.scope, employee_id = excluded.employee_id, removed = excluded.removed`)
    .bind(...(id === 'new' ? [] : [id]), date, row.name, row.description, row.direction, row.unit, row.value, employee === null ? row.scope : 'employee', employee, removed ? 1 : 0);
}
// Stopping a rule from a day drops the versions planned from that day on.
export const deleteRuleVersionsFrom = (db: D1Database, id: number, date: string) =>
  db.prepare('DELETE FROM pay_rule_versions WHERE rule_id = ? AND effective_date >= ?').bind(id, date);

export const setOwnShifts = (db: D1Database, id: number, on: boolean) =>
  db.prepare('UPDATE employees SET can_edit_own_shifts = ? WHERE id = ?').bind(on ? 1 : 0, id);
export const stopEmployees = (db: D1Database, ids: number[], today: string) =>
  db.prepare(`UPDATE employees SET active = 0, inactive_since = ? WHERE id IN (${ids.map(() => '?').join(',')})`).bind(today, ...ids); // sql-safe: only '?' placeholders are added
