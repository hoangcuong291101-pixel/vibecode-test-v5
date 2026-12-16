import { requirePermission } from '../../core/helpers/shop-roles';
import type { WorkspaceRole } from '../../core/helpers/shop-roles';
import type { UpdateShopSettingsInput } from './shop-settings.schema';
import { findOrCreateShopSettings, updateShopSettingsRow } from './shop-settings.repo';

export async function getShopSettings(db: D1Database, workspaceId: number) {
  return findOrCreateShopSettings(db, workspaceId, new Date().toISOString());
}

export async function updateShopSettings(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  input: UpdateShopSettingsInput,
) {
  requirePermission(role, 'shop.edit');
  const now = new Date().toISOString();
  await updateShopSettingsRow(db, workspaceId, input, now);
  return findOrCreateShopSettings(db, workspaceId, now);
}
