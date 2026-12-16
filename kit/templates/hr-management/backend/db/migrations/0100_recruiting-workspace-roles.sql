PRAGMA defer_foreign_keys = on;

CREATE TABLE workspace_members_new (
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id),
  role TEXT NOT NULL CHECK (role IN ('owner', 'admin', 'recruiter', 'interviewer')),
  joined_at TEXT NOT NULL,
  PRIMARY KEY (workspace_id, user_id)
);

INSERT INTO workspace_members_new (workspace_id, user_id, role, joined_at)
SELECT workspace_id, user_id, role, joined_at FROM workspace_members;

DROP TABLE workspace_members;
ALTER TABLE workspace_members_new RENAME TO workspace_members;

CREATE INDEX idx_workspace_members_user ON workspace_members (user_id);
CREATE UNIQUE INDEX idx_workspace_members_owner ON workspace_members (workspace_id) WHERE role = 'owner';
