CREATE TABLE IF NOT EXISTS recurring_rules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  wallet_id INTEGER NOT NULL REFERENCES wallets(id),
  to_wallet_id INTEGER REFERENCES wallets(id),
  category_id INTEGER REFERENCES categories(id),
  note TEXT NOT NULL DEFAULT '',
  frequency TEXT NOT NULL CHECK (frequency IN ('daily', 'weekly', 'monthly')),
  start_date TEXT NOT NULL,
  end_date TEXT,
  next_date TEXT NOT NULL,
  paused INTEGER NOT NULL DEFAULT 0 CHECK (paused IN (0, 1)),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (
    (type = 'transfer' AND to_wallet_id IS NOT NULL AND category_id IS NULL AND to_wallet_id <> wallet_id)
    OR (type IN ('income', 'expense') AND category_id IS NOT NULL AND to_wallet_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_recurring_user_paused_next ON recurring_rules(user_id, paused, next_date);
