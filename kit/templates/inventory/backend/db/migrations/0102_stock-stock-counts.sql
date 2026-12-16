CREATE TABLE stock_counts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'balanced', 'cancelled')),
  note TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  balanced_at TEXT NULL,
  balanced_by INTEGER NULL REFERENCES users(id),
  in_doc_id INTEGER NULL REFERENCES stock_docs(id),
  out_doc_id INTEGER NULL REFERENCES stock_docs(id),
  cancelled_at TEXT NULL,
  cancelled_by INTEGER NULL REFERENCES users(id),
  UNIQUE (workspace_id, code)
);

CREATE INDEX idx_stock_counts_ws ON stock_counts (workspace_id, status, created_at DESC, id DESC);

CREATE TABLE stock_count_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  count_id INTEGER NOT NULL REFERENCES stock_counts(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  counted_qty INTEGER NULL CHECK (counted_qty >= 0),
  system_qty INTEGER NULL,
  diff INTEGER NULL,
  unit_cost INTEGER NULL,
  UNIQUE (count_id, product_id)
);
