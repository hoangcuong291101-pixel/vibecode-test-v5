-- Employees (HR records, optionally converted from an application)
CREATE TABLE employees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NULL,
  phone TEXT NULL,
  date_of_birth TEXT NULL,
  gender TEXT NULL CHECK (gender IN ('male', 'female', 'other')),
  address TEXT NULL,
  id_number TEXT NULL,
  department_id INTEGER NOT NULL REFERENCES departments(id),
  title TEXT NOT NULL,
  work_location TEXT NULL,
  start_date TEXT NOT NULL,
  contract_type TEXT NOT NULL CHECK (contract_type IN ('probation', 'fixed_term', 'indefinite', 'part_time', 'intern')),
  contract_end_date TEXT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'probation', 'left')),
  left_date TEXT NULL,
  base_salary INTEGER NULL,
  application_id INTEGER NULL UNIQUE REFERENCES applications(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_employees_ws_status ON employees (workspace_id, status);
