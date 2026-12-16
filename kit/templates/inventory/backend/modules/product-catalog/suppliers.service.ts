import { BusinessError } from '../../core/errors';
import { requirePermission } from '../../core/helpers/shop-roles';
import type { WorkspaceRole } from '../../core/helpers/shop-roles';
import { normalise } from '../../core/utils/text';
import type { SupplierInput } from './product-catalog.schema';
import {
  deleteSupplierRow,
  findSupplierById,
  insertSupplier,
  listSuppliers,
  updateSupplierRow,
} from './suppliers.repo';

const buildSearchText = (name: string, phone: string) => normalise(`${name} ${phone}`);

export async function listAllSuppliers(db: D1Database, workspaceId: number, rawQ: string) {
  return listSuppliers(db, workspaceId, normalise(rawQ.trim()));
}

export async function createNewSupplier(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  input: SupplierInput,
) {
  requirePermission(role, 'catalog.manage');
  const now = new Date().toISOString();
  const id = await insertSupplier(db, workspaceId, {
    ...input,
    searchText: buildSearchText(input.name, input.phone),
    now,
  });
  return (await findSupplierById(db, workspaceId, id))!;
}

export async function updateSupplier(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  id: number,
  input: Partial<SupplierInput>,
) {
  requirePermission(role, 'catalog.manage');
  const existing = await findSupplierById(db, workspaceId, id);
  if (!existing) throw new BusinessError(404, 'Không tìm thấy nhà cung cấp này.');
  const merged = {
    name: input.name ?? existing.name,
    phone: input.phone ?? existing.phone,
    address: input.address ?? existing.address,
    note: input.note ?? existing.note,
  };
  await updateSupplierRow(db, workspaceId, id, {
    ...merged,
    searchText: buildSearchText(merged.name, merged.phone),
    now: new Date().toISOString(),
  });
  return (await findSupplierById(db, workspaceId, id))!;
}

export async function removeSupplier(db: D1Database, workspaceId: number, role: WorkspaceRole, id: number) {
  requirePermission(role, 'catalog.manage');
  const existing = await findSupplierById(db, workspaceId, id);
  if (!existing) throw new BusinessError(404, 'Không tìm thấy nhà cung cấp này.');
  try {
    await deleteSupplierRow(db, workspaceId, id);
  } catch (err) {
    if (err instanceof Error && err.message.includes('FOREIGN KEY')) {
      throw new BusinessError(409, 'Nhà cung cấp đã có phiếu nhập, không xoá được.');
    }
    throw err;
  }
}
