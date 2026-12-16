// LAYER 4 · repositories: period milestones, snapshots taken when a period closes, payslip edits, error reports.
import type { PersonPeriod } from '../../core/pure/timesheet/attendance-calc';
import type { PayLine } from "./pay-domain";
import type { PayEdits } from '../../core/pure/timesheet/types';

export type ClosedFlags = { attendance: boolean; payroll: boolean };
export async function closedFlags(db: D1Database, key: string): Promise<ClosedFlags> {
  const row = await db.prepare('SELECT attendance_closed_at AS a, payroll_closed_at AS p FROM periods WHERE period_key = ?').bind(key).first<{ a: string | null; p: string | null }>();
  return { attendance: Boolean(row?.a), payroll: Boolean(row?.p) };
}
// Marks one step done; returns true only for the caller that did it (a second run gets false).
export async function claimStep(db: D1Database, key: string, step: 'attendance' | 'payroll', at: string): Promise<boolean> {
  const column = step === 'attendance' ? 'attendance_closed_at' : 'payroll_closed_at';
  const sql = `INSERT INTO periods (period_key, ${column}) VALUES (?, ?) ON CONFLICT(period_key) DO UPDATE SET ${column} = excluded.${column} WHERE periods.${column} IS NULL RETURNING period_key`; // sql-safe: column is one of two fixed names
  const row = await db.prepare(sql).bind(key, at).first();
  return Boolean(row);
}
export const attendanceSnapshot = (db: D1Database, key: string, employee: number, data: PersonPeriod) =>
  db.prepare('INSERT OR IGNORE INTO attendance_snapshots (period_key, employee_id, data) VALUES (?, ?, ?)').bind(key, employee, JSON.stringify(data));
export const payslipSnapshot = (db: D1Database, key: string, employee: number, stage: 'draft' | 'final', line: PayLine) =>
  db.prepare('INSERT OR IGNORE INTO payslip_snapshots (period_key, employee_id, stage, data) VALUES (?, ?, ?, ?)').bind(key, employee, stage, JSON.stringify(line));

export async function readAttendanceSnapshots(db: D1Database, key: string): Promise<Map<number, PersonPeriod>> {
  const rows = await db.prepare('SELECT employee_id, data FROM attendance_snapshots WHERE period_key = ? ORDER BY employee_id').bind(key).all<{ employee_id: number; data: string }>();
  return new Map(rows.results.map(row => [Number(row.employee_id), JSON.parse(row.data) as PersonPeriod]));
}
export async function readPayslips(db: D1Database, key: string, stage: 'draft' | 'final'): Promise<Map<number, PayLine>> {
  const rows = await db.prepare('SELECT employee_id, data FROM payslip_snapshots WHERE period_key = ? AND stage = ? ORDER BY employee_id').bind(key, stage).all<{ employee_id: number; data: string }>();
  return new Map(rows.results.map(row => [Number(row.employee_id), JSON.parse(row.data) as PayLine]));
}
export async function readPayEdits(db: D1Database, key: string): Promise<PayEdits> {
  const [over, manual] = await db.batch<Record<string, unknown>>([
    db.prepare('SELECT employee_id, item_key, amount, note, removed FROM pay_edits WHERE period_key = ? ORDER BY id').bind(key),
    db.prepare('SELECT id, employee_id, name, amount, note FROM pay_manual_items WHERE period_key = ? ORDER BY id').bind(key),
  ]);
  const edits: PayEdits = {};
  const of = (id: number) => (edits[id] ??= { over: {}, manual: [] });
  for (const row of over.results) {
    of(Number(row.employee_id)).over[String(row.item_key)] = { key: String(row.item_key), amount: Number(row.amount), note: String(row.note), removed: row.removed === 1 };
  }
  for (const row of manual.results) {
    of(Number(row.employee_id)).manual.push({ id: Number(row.id), name: String(row.name), amount: Number(row.amount), note: String(row.note) });
  }
  return edits;
}
export const upsertPayEdit = (db: D1Database, key: string, employee: number, item: string, amount: number, note: string, removed: boolean) =>
  db.prepare(`INSERT INTO pay_edits (period_key, employee_id, item_key, amount, note, removed) VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(period_key, employee_id, item_key) DO UPDATE SET amount = excluded.amount, note = excluded.note, removed = excluded.removed`)
    .bind(key, employee, item, amount, note, removed ? 1 : 0);
export const insertManualItem = (db: D1Database, key: string, employee: number, name: string, amount: number, note: string) =>
  db.prepare('INSERT INTO pay_manual_items (period_key, employee_id, name, amount, note) VALUES (?, ?, ?, ?, ?)').bind(key, employee, name, amount, note);
export const updateManualItem = (db: D1Database, id: number, amount: number, note: string) =>
  db.prepare('UPDATE pay_manual_items SET amount = ?, note = ? WHERE id = ?').bind(amount, note, id);
export const deleteManualItem = (db: D1Database, id: number) => db.prepare('DELETE FROM pay_manual_items WHERE id = ?').bind(id);

export type ReportRow = { id: number; employeeId: number; fullName: string; kind: 'attendance' | 'payroll'; period: string; date: string; message: string; status: 'open' | 'resolved'; reply: string };
export async function listReports(db: D1Database, key: string | null, employee: number | null): Promise<ReportRow[]> {
  const where = ['1 = 1'];
  const args: unknown[] = [];
  if (key) { where.push('r.period_key = ?'); args.push(key); }
  if (employee !== null) { where.push('r.employee_id = ?'); args.push(employee); }
  const rows = await db.prepare(`SELECT r.id, r.employee_id AS employeeId, e.full_name AS fullName, r.kind, r.period_key AS period, r.created_date AS date, r.message, r.status, r.reply
    FROM reports r JOIN employees e ON e.id = r.employee_id WHERE ${where.join(' AND ')} ORDER BY r.id`).bind(...args).all<ReportRow>();
  return rows.results;
}
export const insertReport = (db: D1Database, row: { employee: number; kind: string; period: string; date: string; message: string }) =>
  db.prepare("INSERT INTO reports (employee_id, kind, period_key, created_date, message, status) VALUES (?, ?, ?, ?, ?, 'open')")
    .bind(row.employee, row.kind, row.period, row.date, row.message);
export const resolveReport = (db: D1Database, id: number, reply: string) =>
  db.prepare("UPDATE reports SET status = 'resolved', reply = ? WHERE id = ? AND status = 'open'").bind(reply, id);
