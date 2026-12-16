-- Mã mời mở của cửa hàng: mỗi cửa hàng có một mã còn hiệu lực, tạo mã mới thì mã cũ bị thu hồi.
CREATE TABLE shop_invite_codes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  workspace_id INTEGER NOT NULL REFERENCES workspaces(id) ON DELETE CASCADE,
  invite_code TEXT NOT NULL UNIQUE,
  created_by INTEGER NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  revoked_at TEXT NULL
);

CREATE INDEX idx_shop_invite_codes_ws ON shop_invite_codes (workspace_id, revoked_at);
