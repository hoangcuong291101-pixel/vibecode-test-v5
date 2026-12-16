CREATE TABLE workspace_signup_invitations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  invited_by INTEGER NOT NULL REFERENCES users(id),
  username TEXT NOT NULL,
  nonce TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  UNIQUE (workspace_id, username)
);

CREATE TABLE invitation_signing_key (id INTEGER PRIMARY KEY CHECK (id = 1), secret TEXT NOT NULL);
INSERT INTO invitation_signing_key (id, secret) VALUES (1, lower(hex(randomblob(32))));

CREATE TABLE invitation_lookup_limits (
  user_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  minute INTEGER NOT NULL,
  queries INTEGER NOT NULL
);
