CREATE TABLE notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  actor_id INTEGER NOT NULL REFERENCES users(id),
  type TEXT NOT NULL CHECK (type IN ('invited', 'invite_accepted', 'invite_declined', 'assigned', 'commented', 'status_changed')),
  workspace_id INTEGER NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  task_id INTEGER NULL,
  invitation_id INTEGER NULL REFERENCES workspace_invitations(id) ON DELETE CASCADE,
  created_at TEXT NOT NULL,
  read_at TEXT NULL
);

CREATE INDEX idx_notifications_recipient ON notifications (recipient_id, created_at);
CREATE INDEX idx_notifications_unread ON notifications (recipient_id, read_at);
