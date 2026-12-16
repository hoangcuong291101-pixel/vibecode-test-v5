-- Candidate activity timeline and assigned tasks (manual & scorecard)
CREATE TABLE activities (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  candidate_id INTEGER NOT NULL REFERENCES candidates(id) ON DELETE CASCADE,
  application_id INTEGER NULL REFERENCES applications(id) ON DELETE SET NULL,
  kind TEXT NOT NULL CHECK (kind IN ('note', 'call', 'email', 'system')),
  content TEXT NOT NULL,
  actor_id INTEGER NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE INDEX idx_activities_candidate ON activities (candidate_id, created_at DESC);
CREATE INDEX idx_activities_ws_recent ON activities (workspace_id, created_at DESC);

CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  candidate_id INTEGER NULL REFERENCES candidates(id) ON DELETE CASCADE,
  interview_id INTEGER NULL REFERENCES interviews(id) ON DELETE CASCADE,
  kind TEXT NOT NULL DEFAULT 'manual' CHECK (kind IN ('manual', 'scorecard')),
  assignee_id INTEGER NOT NULL REFERENCES users(id),
  due_date TEXT NULL,
  done INTEGER NOT NULL DEFAULT 0,
  done_at TEXT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_tasks_assignee ON tasks (workspace_id, assignee_id, done, due_date);
CREATE INDEX idx_tasks_candidate ON tasks (candidate_id);
