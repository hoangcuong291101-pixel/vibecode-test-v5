-- Candidates, applications (kanban cards), and candidate labels
CREATE TABLE candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  full_name TEXT NOT NULL,
  email TEXT NULL,
  phone TEXT NULL,
  location TEXT NULL,
  headline TEXT NULL,
  source TEXT NOT NULL DEFAULT 'other' CHECK (source IN ('careers_page', 'facebook', 'topcv', 'vietnamworks', 'linkedin', 'referral', 'other')),
  source_note TEXT NULL,
  primary_file_id INTEGER NULL,
  last_activity_at TEXT NULL,
  created_by INTEGER NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE UNIQUE INDEX idx_candidates_ws_email ON candidates (workspace_id, lower(email)) WHERE email IS NOT NULL AND email != '';
CREATE INDEX idx_candidates_ws ON candidates (workspace_id);

CREATE TABLE applications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  candidate_id INTEGER NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  job_id INTEGER NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  stage_key TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'rejected')),
  rejected_at TEXT NULL,
  reject_reason TEXT NULL,
  hired_at TEXT NULL,
  won_at TEXT NULL,
  stage_changed_at TEXT NOT NULL,
  employee_id INTEGER NULL,
  cover_letter TEXT NULL,
  seen_at TEXT NULL,
  applied_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (candidate_id, job_id)
);

CREATE INDEX idx_applications_board ON applications (workspace_id, stage_key, status, position);
CREATE INDEX idx_applications_job ON applications (job_id, status);

CREATE TABLE candidate_labels (
  candidate_id INTEGER NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  label_id INTEGER NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
  PRIMARY KEY (candidate_id, label_id)
);
