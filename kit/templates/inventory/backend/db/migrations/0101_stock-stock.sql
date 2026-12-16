CREATE TABLE stock_docs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('in', 'out')),
  reason TEXT NOT NULL CHECK (reason IN ('purchase', 'adjust_up', 'damaged', 'internal', 'adjust_down')),
  supplier_id INTEGER NULL REFERENCES suppliers(id) ON DELETE RESTRICT,
  note TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'done' CHECK (status IN ('done', 'cancelled')),
  total_cost INTEGER NOT NULL DEFAULT 0 CHECK (total_cost >= 0),
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  cancelled_at TEXT NULL,
  cancelled_by INTEGER NULL REFERENCES users(id),
  cancel_reason TEXT NOT NULL DEFAULT '',
  UNIQUE (workspace_id, code)
);

CREATE INDEX idx_stock_docs_ws ON stock_docs (workspace_id, type, created_at DESC, id DESC);

CREATE TABLE stock_doc_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  doc_id INTEGER NOT NULL REFERENCES stock_docs(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_cost INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost >= 0)
);

CREATE INDEX idx_stock_doc_lines_doc ON stock_doc_lines (doc_id);

CREATE TABLE stock_movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  qty_change INTEGER NOT NULL CHECK (qty_change <> 0),
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  source_type TEXT NOT NULL CHECK (source_type IN ('in', 'out', 'in_cancel', 'out_cancel', 'sale', 'sale_cancel')),
  source_id INTEGER NOT NULL,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE INDEX idx_stock_movements_prod ON stock_movements (workspace_id, product_id, created_at DESC, id DESC);
CREATE INDEX idx_stock_movements_ws ON stock_movements (workspace_id, created_at DESC, id DESC);
