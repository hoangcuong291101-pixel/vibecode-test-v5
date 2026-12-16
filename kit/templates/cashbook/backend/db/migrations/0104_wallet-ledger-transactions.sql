CREATE TABLE IF NOT EXISTS transactions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('income', 'expense', 'transfer', 'debt_in', 'debt_out')),
  amount INTEGER NOT NULL CHECK (amount > 0),
  wallet_id INTEGER NOT NULL REFERENCES wallets(id),
  to_wallet_id INTEGER REFERENCES wallets(id),
  category_id INTEGER REFERENCES categories(id),
  debt_id INTEGER REFERENCES debts(id) ON DELETE CASCADE,
  recurring_id INTEGER REFERENCES recurring_rules(id) ON DELETE SET NULL,
  date TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  search_text TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  CHECK (
    (type = 'transfer' AND to_wallet_id IS NOT NULL AND category_id IS NULL AND to_wallet_id <> wallet_id AND debt_id IS NULL)
    OR (type IN ('income', 'expense') AND category_id IS NOT NULL AND to_wallet_id IS NULL AND debt_id IS NULL)
    OR (type IN ('debt_in', 'debt_out') AND debt_id IS NOT NULL AND to_wallet_id IS NULL AND category_id IS NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_tx_user_date_id ON transactions(user_id, date DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_tx_user_wallet ON transactions(user_id, wallet_id);
CREATE INDEX IF NOT EXISTS idx_tx_user_to_wallet ON transactions(user_id, to_wallet_id);
CREATE INDEX IF NOT EXISTS idx_tx_user_cat_date ON transactions(user_id, category_id, date);
CREATE INDEX IF NOT EXISTS idx_tx_debt ON transactions(debt_id);
CREATE INDEX IF NOT EXISTS idx_tx_recurring ON transactions(recurring_id);
