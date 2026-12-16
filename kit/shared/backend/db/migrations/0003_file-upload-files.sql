-- Images on R2: bytes live in the R2 bucket FILES, one row per image here.
CREATE TABLE files (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  r2_key TEXT NOT NULL UNIQUE,
  owner_type TEXT NOT NULL CHECK (owner_type IN ('avatar', 'comment')),
  owner_id INTEGER NULL,
  workspace_id INTEGER NULL REFERENCES workspaces (id) ON DELETE CASCADE,
  uploaded_by INTEGER NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  original_name TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_files_owner ON files (owner_type, owner_id);
CREATE INDEX idx_files_workspace ON files (workspace_id);
