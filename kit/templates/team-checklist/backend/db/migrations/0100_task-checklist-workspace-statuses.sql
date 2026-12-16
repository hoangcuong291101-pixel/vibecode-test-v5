CREATE TABLE workspace_statuses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  name_key TEXT NOT NULL,
  color TEXT NOT NULL,
  is_complete INTEGER NOT NULL DEFAULT 0,
  is_default INTEGER NOT NULL DEFAULT 0,
  UNIQUE (workspace_id, name_key)
);

CREATE UNIQUE INDEX idx_workspace_statuses_default ON workspace_statuses(workspace_id) WHERE is_default = 1;

CREATE TRIGGER workspace_initial_status AFTER INSERT ON workspaces BEGIN
  INSERT INTO workspace_statuses (workspace_id, name, name_key, color, is_default)
  VALUES (NEW.id, 'Chưa bắt đầu', 'chua bat dau', 'gray', 1);
END;
