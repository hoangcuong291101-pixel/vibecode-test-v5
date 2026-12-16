export type SupplierRecord = {
  id: number;
  workspaceId: number;
  name: string;
  phone: string;
  address: string;
  note: string;
  createdAt: string;
  updatedAt: string;
};

type SupplierRow = {
  id: number;
  workspace_id: number;
  name: string;
  phone: string;
  address: string;
  note: string;
  created_at: string;
  updated_at: string;
};

const toSupplier = (r: SupplierRow): SupplierRecord => ({
  id: r.id,
  workspaceId: r.workspace_id,
  name: r.name,
  phone: r.phone,
  address: r.address,
  note: r.note,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

export async function listSuppliers(db: D1Database, workspaceId: number, q: string): Promise<SupplierRecord[]> {
  const sql = q
    ? `SELECT * FROM suppliers WHERE workspace_id = ? AND instr(search_text, ?) > 0 ORDER BY name COLLATE NOCASE ASC`
    : `SELECT * FROM suppliers WHERE workspace_id = ? ORDER BY name COLLATE NOCASE ASC`;
  const stmt = q ? db.prepare(sql).bind(workspaceId, q) : db.prepare(sql).bind(workspaceId);
  const rows = await stmt.all<SupplierRow>();
  return rows.results.map(toSupplier);
}

export async function findSupplierById(
  db: D1Database,
  workspaceId: number,
  id: number,
): Promise<SupplierRecord | null> {
  const row = await db
    .prepare('SELECT * FROM suppliers WHERE workspace_id = ? AND id = ?')
    .bind(workspaceId, id)
    .first<SupplierRow>();
  return row ? toSupplier(row) : null;
}

export async function insertSupplier(
  db: D1Database,
  workspaceId: number,
  input: { name: string; phone: string; address: string; note: string; searchText: string; now: string },
): Promise<number> {
  const res = await db
    .prepare(
      `INSERT INTO suppliers (workspace_id, name, phone, address, note, search_text, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(workspaceId, input.name, input.phone, input.address, input.note, input.searchText, input.now, input.now)
    .run();
  return Number(res.meta.last_row_id);
}

export async function updateSupplierRow(
  db: D1Database,
  workspaceId: number,
  id: number,
  input: { name: string; phone: string; address: string; note: string; searchText: string; now: string },
): Promise<void> {
  await db
    .prepare(
      `UPDATE suppliers SET name = ?, phone = ?, address = ?, note = ?, search_text = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
    )
    .bind(input.name, input.phone, input.address, input.note, input.searchText, input.now, workspaceId, id)
    .run();
}

export async function deleteSupplierRow(db: D1Database, workspaceId: number, id: number): Promise<void> {
  await db.prepare('DELETE FROM suppliers WHERE workspace_id = ? AND id = ?').bind(workspaceId, id).run();
}
