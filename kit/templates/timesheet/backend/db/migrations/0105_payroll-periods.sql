-- Automatic periods (O5): the nightly job freezes attendance at attClose and the payslips at payClose.
CREATE TABLE periods (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period_key TEXT NOT NULL UNIQUE,
  attendance_closed_at TEXT,
  payroll_closed_at TEXT
);
-- JSON copy of one person's totals, taken when attendance closes.
CREATE TABLE attendance_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period_key TEXT NOT NULL,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  data TEXT NOT NULL,
  UNIQUE (period_key, employee_id)
);
-- JSON payslip: stage 'draft' = computed at attClose (edits apply on top), 'final' = frozen at payClose.
CREATE TABLE payslip_snapshots (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period_key TEXT NOT NULL,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  stage TEXT NOT NULL CHECK (stage IN ('draft', 'final')),
  data TEXT NOT NULL,
  UNIQUE (period_key, employee_id, stage)
);
-- Admin change to one computed item of a payslip while payroll is under review.
CREATE TABLE pay_edits (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period_key TEXT NOT NULL,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  item_key TEXT NOT NULL,
  amount INTEGER NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  removed INTEGER NOT NULL DEFAULT 0 CHECK (removed IN (0, 1)),
  UNIQUE (period_key, employee_id, item_key)
);
CREATE TABLE pay_manual_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  period_key TEXT NOT NULL,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  amount INTEGER NOT NULL,
  note TEXT NOT NULL
);
