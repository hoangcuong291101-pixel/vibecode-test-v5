CREATE TABLE contacts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'person' CHECK (type IN ('person', 'company')),
  name TEXT NOT NULL,
  company TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  search_text TEXT NOT NULL DEFAULT '',
  owner_id INTEGER NOT NULL REFERENCES users(id),
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_contacts_workspace ON contacts (workspace_id, updated_at DESC);
CREATE INDEX idx_contacts_owner ON contacts (workspace_id, owner_id);

CREATE TABLE contact_labels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  color TEXT NOT NULL DEFAULT 'teal' CHECK (color IN ('gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple')),
  created_at TEXT NOT NULL
);

CREATE UNIQUE INDEX idx_contact_labels_unique ON contact_labels (workspace_id, normalized_name);

CREATE TABLE contact_label_links (
  contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  label_id INTEGER NOT NULL REFERENCES contact_labels(id) ON DELETE CASCADE,
  PRIMARY KEY (contact_id, label_id)
);

CREATE TABLE contact_notes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  contact_id INTEGER NOT NULL REFERENCES contacts(id) ON DELETE CASCADE,
  type TEXT NOT NULL DEFAULT 'call' CHECK (type IN ('call', 'meeting', 'other')),
  content TEXT NOT NULL,
  noted_at TEXT NOT NULL,
  author_id INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_contact_notes_contact ON contact_notes (contact_id, noted_at DESC, id DESC);
