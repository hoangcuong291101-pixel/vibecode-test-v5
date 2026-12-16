// LAYER 4 · repositories: leave requests (reads come with loadWorld).
export const insertLeave = (db: D1Database, row: { employee: number; start: string; end: string; reason: string; created: string }) =>
  db.prepare("INSERT INTO leave_requests (employee_id, start_date, end_date, reason, created_date, status) VALUES (?, ?, ?, ?, ?, 'pending')")
    .bind(row.employee, row.start, row.end, row.reason, row.created);
// Only a pending request changes; the caller checks meta.changes to catch a race.
export const decideLeave = (db: D1Database, id: number, status: string, note: string) =>
  db.prepare("UPDATE leave_requests SET status = ?, note = ? WHERE id = ? AND status = 'pending'").bind(status, note, id);
