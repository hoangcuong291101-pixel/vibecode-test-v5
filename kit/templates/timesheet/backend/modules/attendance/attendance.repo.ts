// LAYER 4 · repositories: time entries (one per person per work day).
export const insertEntry = (db: D1Database, row: { employee: number; date: string; inAt: string; outAt: string | null; source: string; reason: string }) =>
  db.prepare('INSERT INTO time_entries (employee_id, work_date, in_at, out_at, source, reason) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(row.employee, row.date, row.inAt, row.outAt, row.source, row.reason);
// Only closes an entry that is still open (two taps at once close it once).
export const closeEntry = (db: D1Database, id: number, outAt: string) =>
  db.prepare('UPDATE time_entries SET out_at = ? WHERE id = ? AND out_at IS NULL').bind(outAt, id);
export const updateEntry = (db: D1Database, id: number, inAt: string, outAt: string | null, reason: string) =>
  db.prepare("UPDATE time_entries SET in_at = ?, out_at = ?, reason = ?, source = 'manual' WHERE id = ?").bind(inAt, outAt, reason, id);
