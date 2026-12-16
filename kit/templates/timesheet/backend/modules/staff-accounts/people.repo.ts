// LAYER 4 · repositories: employee profiles, pay rates, weekly patterns and employee accounts.
import type { PasswordHash } from '../../core/lib/password';

export type ProfileRow = {
  fullName: string; position: string; phone: string; birthDate: string; startDate: string; scheduleType: 'fixed' | 'shift';
  active: boolean; canEditOwnShifts: boolean;
};
// Inside one batch the new row is the newest employee: the batch runs as a single transaction.
const NEW_ID = '(SELECT max(id) FROM employees)';
type Target = number | 'new';
const idSql = (target: Target) => (target === 'new' ? NEW_ID : '?');
const idArgs = (target: Target) => (target === 'new' ? [] : [target]);

export function insertProfile(db: D1Database, row: ProfileRow, today: string) {
  return db.prepare(`INSERT INTO employees (full_name, position, phone, birth_date, start_date, schedule_type, active, inactive_since, can_edit_own_shifts)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).bind(row.fullName, row.position, row.phone, row.birthDate, row.startDate, row.scheduleType,
    row.active ? 1 : 0, row.active ? null : today, row.canEditOwnShifts ? 1 : 0);
}
export function updateProfile(db: D1Database, id: number, row: ProfileRow, today: string) {
  return db.prepare(`UPDATE employees SET full_name = ?, position = ?, phone = ?, birth_date = ?, start_date = ?, schedule_type = ?, active = ?,
    inactive_since = CASE WHEN ? = 1 THEN NULL ELSE COALESCE(inactive_since, ?) END, can_edit_own_shifts = ? WHERE id = ?`)
    .bind(row.fullName, row.position, row.phone, row.birthDate, row.startDate, row.scheduleType, row.active ? 1 : 0, row.active ? 1 : 0, today,
      row.canEditOwnShifts ? 1 : 0, id);
}
export function upsertRate(db: D1Database, target: Target, rate: { date: string; kind: string; amount: number }) {
  const employeeId = idSql(target); // sql-safe: fixed subquery or a bound placeholder
  return db.prepare(`INSERT INTO employee_rates (employee_id, effective_date, kind, amount) VALUES (`
    + employeeId + `, ?, ?, ?)
    ON CONFLICT (employee_id, effective_date) DO UPDATE SET kind = excluded.kind, amount = excluded.amount`)
    .bind(...idArgs(target), rate.date, rate.kind, rate.amount);
}
export function upsertPattern(db: D1Database, target: Target, date: string, shifts: (number | null)[]) {
  const employeeId = idSql(target); // sql-safe: fixed subquery or a bound placeholder
  return db.prepare(`INSERT INTO standing_shifts (employee_id, effective_date, shifts) VALUES (`
    + employeeId + `, ?, ?)
    ON CONFLICT (employee_id, effective_date) DO UPDATE SET shifts = excluded.shifts`).bind(...idArgs(target), date, JSON.stringify(shifts));
}
export function insertAccount(db: D1Database, target: Target, username: string, password: PasswordHash, profile: { fullName: string; active: boolean }, now: string) {
  return db.prepare(`INSERT INTO users (username, display_name, password_hash, password_salt, password_iterations, created_at, disabled_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)`).bind(username, profile.fullName, password.hash, password.salt, password.iterations, now, profile.active ? null : now);
}
export function insertStaffRole(db: D1Database, target: Target) {
  const employeeId = idSql(target); // sql-safe: fixed subquery or a bound placeholder
  return db.prepare(`INSERT INTO staff_roles (user_id, employee_id, role) VALUES ((SELECT max(id) FROM users), `
    + employeeId + `, 'employee')`).bind(...idArgs(target));
}
// Keep the sign-in name in step with the profile name.
export function syncDisplayName(db: D1Database, employeeId: number, fullName: string) {
  return db.prepare(`UPDATE users SET display_name = ? WHERE id = (SELECT user_id FROM staff_roles WHERE employee_id = ?)`).bind(fullName, employeeId);
}
// A new password also clears the lock and signs the account out everywhere (the second statement).
export function updateAccount(db: D1Database, employeeId: number, username: string, password: PasswordHash | null) {
  return password
    ? [db.prepare(`UPDATE users SET username = ?, password_hash = ?, password_salt = ?, password_iterations = ?, failed_attempts = 0, locked_until = NULL
        WHERE id = (SELECT user_id FROM staff_roles WHERE employee_id = ?)`).bind(username, password.hash, password.salt, password.iterations, employeeId),
      db.prepare(`DELETE FROM sessions WHERE user_id = (SELECT user_id FROM staff_roles WHERE employee_id = ?)`).bind(employeeId)]
    : [db.prepare(`UPDATE users SET username = ? WHERE id = (SELECT user_id FROM staff_roles WHERE employee_id = ?)`).bind(username, employeeId)];
}
export async function usernameTaken(db: D1Database, username: string, employeeId: number | null) {
  const row = await db.prepare(`SELECT 1 AS hit FROM users WHERE username = ?
    AND id NOT IN (SELECT user_id FROM staff_roles WHERE employee_id IS ?)`).bind(username, employeeId).first();
  return row !== null;
}
