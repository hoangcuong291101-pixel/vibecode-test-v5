import { BusinessError } from '../../core/errors';
import { requirePermission } from '../../core/helpers/shop-roles';
import type { WorkspaceRole } from '../../core/helpers/shop-roles';
import {
  deleteCategory,
  findCategoryById,
  insertCategory,
  listCategories,
  updateCategory,
} from './categories.repo';

export async function listAllCategories(db: D1Database, workspaceId: number) {
  return listCategories(db, workspaceId);
}

export async function createNewCategory(db: D1Database, workspaceId: number, role: WorkspaceRole, name: string) {
  requirePermission(role, 'catalog.manage');
  const existingList = await listCategories(db, workspaceId);
  if (existingList.some((c) => c.name.toLocaleLowerCase('vi-VN') === name.toLocaleLowerCase('vi-VN'))) {
    throw new BusinessError(409, 'Tên danh mục đã tồn tại.');
  }
  const now = new Date().toISOString();
  const id = await insertCategory(db, workspaceId, name, now);
  if (id === null) throw new BusinessError(409, 'Tên danh mục đã tồn tại.');
  return (await findCategoryById(db, workspaceId, id))!;
}

export async function renameCategory(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  id: number,
  name: string,
) {
  requirePermission(role, 'catalog.manage');
  const existing = await findCategoryById(db, workspaceId, id);
  if (!existing) throw new BusinessError(404, 'Không tìm thấy danh mục này.');
  const existingList = await listCategories(db, workspaceId);
  if (existingList.some((c) => c.id !== id && c.name.toLocaleLowerCase('vi-VN') === name.toLocaleLowerCase('vi-VN'))) {
    throw new BusinessError(409, 'Tên danh mục đã tồn tại.');
  }
  const ok = await updateCategory(db, workspaceId, id, name, new Date().toISOString());
  if (!ok) throw new BusinessError(409, 'Tên danh mục đã tồn tại.');
  return (await findCategoryById(db, workspaceId, id))!;
}

export async function removeCategory(db: D1Database, workspaceId: number, role: WorkspaceRole, id: number) {
  requirePermission(role, 'catalog.manage');
  const existing = await findCategoryById(db, workspaceId, id);
  if (!existing) throw new BusinessError(404, 'Không tìm thấy danh mục này.');
  if (existing.productCount > 0) {
    throw new BusinessError(409, 'Danh mục đang có sản phẩm, hãy chuyển sản phẩm sang danh mục khác trước.');
  }
  await deleteCategory(db, workspaceId, id);
}
