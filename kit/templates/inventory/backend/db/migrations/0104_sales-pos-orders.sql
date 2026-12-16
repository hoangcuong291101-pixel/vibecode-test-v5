CREATE TABLE sales_orders (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'done' CHECK (status IN ('done', 'cancelled')),
  subtotal INTEGER NOT NULL CHECK (subtotal >= 0),
  discount INTEGER NOT NULL DEFAULT 0 CHECK (discount >= 0),
  total INTEGER NOT NULL CHECK (total >= 0 AND total = subtotal - discount),
  cost_total INTEGER NOT NULL DEFAULT 0 CHECK (cost_total >= 0),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('cash', 'transfer')),
  customer_id INTEGER NULL REFERENCES customers(id) ON DELETE RESTRICT,
  customer_name TEXT NOT NULL DEFAULT '',
  customer_phone TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  search_text TEXT NOT NULL DEFAULT '',
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  cancelled_at TEXT NULL,
  cancelled_by INTEGER NULL REFERENCES users(id),
  cancel_reason TEXT NOT NULL DEFAULT '',
  UNIQUE (workspace_id, code)
);

CREATE INDEX idx_sales_orders_ws_created ON sales_orders (workspace_id, created_at DESC, id DESC);
CREATE INDEX idx_sales_orders_ws_status ON sales_orders (workspace_id, status, created_at DESC);
CREATE INDEX idx_sales_orders_ws_customer ON sales_orders (workspace_id, customer_id, created_at DESC);

CREATE TABLE sales_order_lines (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  order_id INTEGER NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  product_id INTEGER NOT NULL REFERENCES products(id) ON DELETE RESTRICT,
  sku TEXT NOT NULL,
  name TEXT NOT NULL,
  unit TEXT NOT NULL,
  qty INTEGER NOT NULL CHECK (qty > 0),
  unit_price INTEGER NOT NULL CHECK (unit_price >= 0),
  unit_cost INTEGER NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  line_total INTEGER NOT NULL CHECK (line_total >= 0),
  line_discount INTEGER NOT NULL DEFAULT 0 CHECK (line_discount >= 0 AND line_discount <= line_total)
);

CREATE INDEX idx_sales_order_lines_order ON sales_order_lines (order_id);
