-- One entry per person per work day (O3). work_date = day of clock-in; out_at NULL = still working.
CREATE TABLE time_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  work_date TEXT NOT NULL,
  in_at TEXT NOT NULL,
  out_at TEXT,
  source TEXT NOT NULL CHECK (source IN ('employee', 'admin', 'manual')),
  reason TEXT NOT NULL DEFAULT '',
  UNIQUE (employee_id, work_date)
);
CREATE INDEX idx_time_entries_date ON time_entries (work_date);
