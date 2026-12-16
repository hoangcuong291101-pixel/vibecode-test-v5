-- Profiles and sign-in accounts (SPEC O1, O2). An employee may have no account yet.
CREATE TABLE employees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  full_name TEXT NOT NULL,
  position TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  birth_date TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL,
  schedule_type TEXT NOT NULL CHECK (schedule_type IN ('fixed', 'shift')),
  active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  inactive_since TEXT,
  can_edit_own_shifts INTEGER NOT NULL DEFAULT 0 CHECK (can_edit_own_shifts IN (0, 1))
);
CREATE TABLE staff_roles (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  employee_id INTEGER UNIQUE REFERENCES employees(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('admin', 'employee')),
  CHECK ((role = 'admin') = (employee_id IS NULL))
);
CREATE UNIQUE INDEX one_admin ON staff_roles(role) WHERE role = 'admin';
-- Stopping a person = disable the account and revoke sessions; active again = enable.
CREATE TRIGGER staff_inactive AFTER UPDATE OF active ON employees BEGIN
  UPDATE users SET disabled_at = CASE WHEN NEW.active = 0 THEN COALESCE(disabled_at, datetime('now')) ELSE NULL END
    WHERE id IN (SELECT user_id FROM staff_roles WHERE employee_id = NEW.id);
  DELETE FROM sessions WHERE NEW.active = 0 AND user_id IN (SELECT user_id FROM staff_roles WHERE employee_id = NEW.id);
END;
-- Pay rate with the day it starts to apply (O4).
CREATE TABLE employee_rates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  effective_date TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('hourly', 'monthly')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  UNIQUE (employee_id, effective_date)
);
