-- One JSON value per settings group (SPEC "Cài đặt"): types, typeDefaults, late, overtime, leave, advance, period, notify.
CREATE TABLE settings (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  group_key TEXT NOT NULL UNIQUE,
  value TEXT NOT NULL
);
-- Office hours, each version applies from its date.
CREATE TABLE fixed_hours (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  effective_date TEXT NOT NULL UNIQUE,
  days TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  break_start TEXT NOT NULL DEFAULT '',
  break_end TEXT NOT NULL DEFAULT ''
);
-- Own hours for one day (set on the schedule day card).
CREATE TABLE day_hours (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  work_date TEXT NOT NULL UNIQUE,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL
);
CREATE TABLE holidays (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  paid INTEGER NOT NULL CHECK (paid IN (0, 1))
);
CREATE TABLE shift_templates (
  id INTEGER PRIMARY KEY AUTOINCREMENT
);
CREATE TABLE shift_template_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  template_id INTEGER NOT NULL REFERENCES shift_templates(id) ON DELETE CASCADE,
  effective_date TEXT NOT NULL,
  name TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  tint TEXT NOT NULL CHECK (tint IN ('violet', 'sky', 'amber', 'rose', 'teal', 'slate')),
  removed INTEGER NOT NULL DEFAULT 0 CHECK (removed IN (0, 1)),
  UNIQUE (template_id, effective_date)
);
-- Weekly pattern of one shift worker: JSON array of 7 template ids (null = off), Monday first.
CREATE TABLE standing_shifts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  effective_date TEXT NOT NULL,
  shifts TEXT NOT NULL,
  UNIQUE (employee_id, effective_date)
);
-- A day whose shifts were edited: its roster_entries replace the weekly patterns for that day.
CREATE TABLE roster_days (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  work_date TEXT NOT NULL UNIQUE
);
CREATE TABLE roster_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  roster_day_id INTEGER NOT NULL REFERENCES roster_days(id) ON DELETE CASCADE,
  template_id INTEGER NOT NULL REFERENCES shift_templates(id),
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  UNIQUE (roster_day_id, employee_id)
);
CREATE TABLE pay_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT
);
CREATE TABLE pay_rule_versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  rule_id INTEGER NOT NULL REFERENCES pay_rules(id) ON DELETE CASCADE,
  effective_date TEXT NOT NULL,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  direction TEXT NOT NULL CHECK (direction IN ('add', 'subtract')),
  unit TEXT NOT NULL CHECK (unit IN ('money', 'perDay', 'percent')),
  value REAL NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('all', 'fixed', 'shift', 'employee')),
  employee_id INTEGER REFERENCES employees(id) ON DELETE CASCADE,
  removed INTEGER NOT NULL DEFAULT 0 CHECK (removed IN (0, 1)),
  UNIQUE (rule_id, effective_date),
  CHECK ((scope = 'employee') = (employee_id IS NOT NULL))
);
