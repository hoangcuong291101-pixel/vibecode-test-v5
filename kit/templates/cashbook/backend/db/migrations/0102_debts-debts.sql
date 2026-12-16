CREATE TABLE IF NOT EXISTS debts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('lend', 'borrow')),
  counterparty TEXT NOT NULL,
  counterparty_key TEXT NOT NULL,
  principal INTEGER NOT NULL CHECK (principal > 0),
  start_date TEXT NOT NULL,
  due_date TEXT,
  note TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_debts_user_kind_due ON debts(user_id, kind, due_date);
