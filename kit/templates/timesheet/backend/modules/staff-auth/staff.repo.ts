// LAYER 4 · repositories: the staff layer on top of the shared users table (role, employee, schedule type).
export type StaffUser = {
  id: number; username: string; displayName: string; role: 'admin' | 'employee';
  employeeId: number | null; scheduleType: 'shift' | 'fixed' | null;
};

// Only enabled accounts: a stopped person has users.disabled_at set.
export function findStaffUser(db: D1Database, userId: number) {
  return db.prepare(`SELECT u.id, u.username, COALESCE(e.full_name, 'Admin') AS displayName, s.role,
    s.employee_id AS employeeId, e.schedule_type AS scheduleType
    FROM users u JOIN staff_roles s ON s.user_id = u.id LEFT JOIN employees e ON e.id = s.employee_id
    WHERE u.id = ? AND u.disabled_at IS NULL`).bind(userId).first<StaffUser>();
}

export function readBadgeCounts(db: D1Database) {
  return db.prepare(`SELECT
    (SELECT count(*) FROM leave_requests WHERE status = 'pending') AS leave,
    (SELECT count(*) FROM advances WHERE status = 'pending') AS advances,
    (SELECT count(*) FROM reports WHERE status = 'open') AS records`).first();
}
