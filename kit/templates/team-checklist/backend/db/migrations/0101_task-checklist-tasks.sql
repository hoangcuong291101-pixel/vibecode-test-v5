CREATE TABLE tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  search_text TEXT NOT NULL DEFAULT '',
  status_id INTEGER REFERENCES workspace_statuses(id) ON DELETE SET NULL,
  due_date TEXT NULL,
  assignee_id INTEGER NULL REFERENCES users(id),
  created_by INTEGER NOT NULL REFERENCES users(id),
  completed_at TEXT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_tasks_workspace_status ON tasks(workspace_id, status_id, assignee_id, due_date);
CREATE INDEX idx_tasks_workspace_assignee ON tasks(workspace_id, assignee_id, status_id, due_date);
CREATE INDEX idx_tasks_workspace_due ON tasks(workspace_id, status_id, due_date);
CREATE INDEX idx_tasks_assignee_due ON tasks(assignee_id, status_id, due_date);

CREATE TRIGGER task_status_scope_insert BEFORE INSERT ON tasks
WHEN NEW.status_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM workspace_statuses WHERE id = NEW.status_id AND workspace_id = NEW.workspace_id
)
BEGIN SELECT RAISE(ABORT, 'status belongs to another workspace'); END;

CREATE TRIGGER task_status_scope_update BEFORE UPDATE OF status_id, workspace_id ON tasks
WHEN NEW.status_id IS NOT NULL AND NOT EXISTS (
  SELECT 1 FROM workspace_statuses WHERE id = NEW.status_id AND workspace_id = NEW.workspace_id
)
BEGIN SELECT RAISE(ABORT, 'status belongs to another workspace'); END;

CREATE TABLE subtasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  done INTEGER NOT NULL DEFAULT 0 CHECK (done IN (0, 1)),
  position INTEGER NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_subtasks_task ON subtasks (task_id, position);

CREATE TABLE labels (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  color TEXT NOT NULL CHECK (color IN ('gray', 'red', 'orange', 'yellow', 'green', 'teal', 'blue', 'purple')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (workspace_id, name_key)
);

CREATE TABLE task_labels (
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  label_id INTEGER NOT NULL REFERENCES labels(id) ON DELETE CASCADE,
  PRIMARY KEY (task_id, label_id)
);

CREATE INDEX idx_task_labels_label ON task_labels (label_id);

CREATE TABLE comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  task_id INTEGER NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
  author_id INTEGER NOT NULL REFERENCES users(id),
  body TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_comments_task ON comments (task_id, created_at, id);
