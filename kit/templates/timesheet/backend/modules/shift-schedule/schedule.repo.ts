// LAYER 4 · repositories: own hours of one day and the edited people list of one shift day.
export const upsertDayHours = (db: D1Database, date: string, start: string, end: string) =>
  db.prepare('INSERT INTO day_hours (work_date, start_time, end_time) VALUES (?, ?, ?) ON CONFLICT (work_date) DO UPDATE SET start_time = excluded.start_time, end_time = excluded.end_time')
    .bind(date, start, end);

// Saves the whole list of a day (template id → people), so the weekly patterns no longer apply to it.
export function replaceRosterDay(db: D1Database, date: string, raw: Record<number, number[]>) {
  const day = '(SELECT id FROM roster_days WHERE work_date = ?)';
  return [
    db.prepare('INSERT OR IGNORE INTO roster_days (work_date) VALUES (?)').bind(date),
    db.prepare(`DELETE FROM roster_entries WHERE roster_day_id = ${day}`).bind(date), // sql-safe: day is a fixed subquery
    ...Object.entries(raw).flatMap(([templateId, people]) => people.map(employeeId =>
      db.prepare(`INSERT INTO roster_entries (roster_day_id, template_id, employee_id) VALUES (${day}, ?, ?)`).bind(date, Number(templateId), employeeId))), // sql-safe: day is a fixed subquery
  ];
}
export const deleteDayHours = (db: D1Database, date: string) => db.prepare('DELETE FROM day_hours WHERE work_date = ?').bind(date);
