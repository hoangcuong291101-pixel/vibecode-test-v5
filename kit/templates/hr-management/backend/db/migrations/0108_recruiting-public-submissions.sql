-- Rate limiting for public careers form submissions
CREATE TABLE public_submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  ip_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX idx_public_submissions_rate ON public_submissions (workspace_id, ip_hash, created_at);
