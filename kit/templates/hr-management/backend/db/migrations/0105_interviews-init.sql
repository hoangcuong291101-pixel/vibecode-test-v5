-- Interviews, assigned interviewers, scorecards, and per-criterion ratings
CREATE TABLE interviews (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  application_id INTEGER NOT NULL REFERENCES applications(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  scheduled_at TEXT NOT NULL,
  duration_minutes INTEGER NOT NULL DEFAULT 60,
  format TEXT NOT NULL CHECK (format IN ('in_person', 'video', 'phone')),
  location_or_link TEXT NULL,
  notes TEXT NULL,
  status TEXT NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'cancelled')),
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_interviews_ws_time ON interviews (workspace_id, scheduled_at);
CREATE INDEX idx_interviews_app ON interviews (application_id);

CREATE TABLE interview_interviewers (
  interview_id INTEGER NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  PRIMARY KEY (interview_id, user_id)
);

CREATE TABLE scorecards (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  interview_id INTEGER NOT NULL REFERENCES interviews(id) ON DELETE CASCADE,
  interviewer_id INTEGER NOT NULL REFERENCES users(id),
  recommendation TEXT NOT NULL CHECK (recommendation IN ('pass', 'hold', 'fail')),
  overall_comment TEXT NULL,
  submitted_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (interview_id, interviewer_id)
);

CREATE TABLE scorecard_ratings (
  scorecard_id INTEGER NOT NULL REFERENCES scorecards(id) ON DELETE CASCADE,
  criterion_id INTEGER NOT NULL REFERENCES job_criteria(id) ON DELETE CASCADE,
  score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
  comment TEXT NULL,
  PRIMARY KEY (scorecard_id, criterion_id)
);
