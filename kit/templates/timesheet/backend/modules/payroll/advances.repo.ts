// LAYER 4 · repositories: salary advances (reads come with loadWorld).
export const insertAdvance = (db: D1Database, row: { employee: number; amount: number; reason: string; date: string }) =>
  db.prepare("INSERT INTO advances (employee_id, amount, reason, created_date, status) VALUES (?, ?, ?, ?, 'pending')")
    .bind(row.employee, row.amount, row.reason, row.date);
// Only a pending request changes; the caller checks meta.changes to catch a race.
export const decideAdvance = (db: D1Database, id: number, status: string, note: string) =>
  db.prepare("UPDATE advances SET status = ?, note = ? WHERE id = ? AND status = 'pending'").bind(status, note, id);
export const latestAdvanceId = async (db: D1Database) =>
  Number((await db.prepare('SELECT max(id) AS id FROM advances').first<{ id: number }>())?.id);
