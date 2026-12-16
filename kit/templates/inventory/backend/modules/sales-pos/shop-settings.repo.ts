export type ShopSettingsRecord = {
  address: string;
  phone: string;
  receiptFooter: string;
  receiptSize: 'a5' | 'k80';
  updatedAt: string;
};

type ShopSettingsRow = {
  address: string;
  phone: string;
  receipt_footer: string;
  receipt_size: 'a5' | 'k80';
  updated_at: string;
};

export async function findOrCreateShopSettings(db: D1Database, workspaceId: number, now: string): Promise<ShopSettingsRecord> {
  await db
    .prepare(
      `INSERT OR IGNORE INTO shop_settings (workspace_id, address, phone, receipt_footer, receipt_size, updated_at)
       VALUES (?, '', '', 'Cảm ơn quý khách, hẹn gặp lại.', 'k80', ?)`,
    )
    .bind(workspaceId, now)
    .run();
  const row = await db
    .prepare('SELECT address, phone, receipt_footer, receipt_size, updated_at FROM shop_settings WHERE workspace_id = ?')
    .bind(workspaceId)
    .first<ShopSettingsRow>();
  return {
    address: row?.address ?? '',
    phone: row?.phone ?? '',
    receiptFooter: row?.receipt_footer ?? 'Cảm ơn quý khách, hẹn gặp lại.',
    receiptSize: row?.receipt_size ?? 'k80',
    updatedAt: row?.updated_at ?? now,
  };
}

export async function updateShopSettingsRow(
  db: D1Database,
  workspaceId: number,
  fields: Partial<Omit<ShopSettingsRecord, 'updatedAt'>>,
  now: string,
): Promise<void> {
  await findOrCreateShopSettings(db, workspaceId, now);
  const sets: string[] = [];
  const binds: unknown[] = [];
  if (fields.address !== undefined) {
    sets.push('address = ?');
    binds.push(fields.address);
  }
  if (fields.phone !== undefined) {
    sets.push('phone = ?');
    binds.push(fields.phone);
  }
  if (fields.receiptFooter !== undefined) {
    sets.push('receipt_footer = ?');
    binds.push(fields.receiptFooter);
  }
  if (fields.receiptSize !== undefined) {
    sets.push('receipt_size = ?');
    binds.push(fields.receiptSize);
  }
  sets.push('updated_at = ?');
  binds.push(now, workspaceId);
  await db.prepare(`UPDATE shop_settings SET ${sets.join(', ')} WHERE workspace_id = ?`).bind(...binds).run(); // sql-safe: static SQL fragment with bound params
}
