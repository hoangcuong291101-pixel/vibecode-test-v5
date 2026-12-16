-- Documents stored on R2 (candidate CVs, employee documents)
CREATE TABLE documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  owner_type TEXT NOT NULL CHECK (owner_type IN ('candidate', 'employee')),
  owner_id INTEGER NULL,
  title TEXT NULL,
  original_name TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size_bytes INTEGER NOT NULL,
  r2_key TEXT NOT NULL UNIQUE,
  uploaded_by INTEGER NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE INDEX idx_documents_owner ON documents (owner_type, owner_id);
CREATE INDEX idx_documents_workspace ON documents (workspace_id);
