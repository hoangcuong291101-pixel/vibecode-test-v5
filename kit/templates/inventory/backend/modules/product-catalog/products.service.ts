import { BusinessError } from '../../core/errors';
import { can, requirePermission } from '../../core/helpers/shop-roles';
import type { WorkspaceRole } from '../../core/helpers/shop-roles';
import { normalise } from '../../core/utils/text';
import type { CreateProductInput, UpdateProductInput } from './product-catalog.schema';
import { findCategoryById } from './categories.repo';
import { nextWorkspaceCode } from './counters.repo';
import {
  findProductById,
  insertProduct,
  listProducts,
  updateProductRow,
} from './products.repo';
import type { ProductListFilter, ProductRecord } from './products.repo';

const buildSearchText = (sku: string, name: string) => normalise(`${sku} ${name}`);

export function serializeProduct(p: ProductRecord, role: WorkspaceRole) {
  if (can(role, 'cost.view')) return p;
  const { costPrice: _omitted, ...rest } = p;
  return rest;
}

export async function listAllProducts(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  filter: ProductListFilter,
) {
  const res = await listProducts(db, workspaceId, {
    ...filter,
    q: normalise(filter.q.trim()),
  });
  return {
    items: res.items.map((p) => serializeProduct(p, role)),
    page: filter.page,
    pageSize: filter.pageSize,
    total: res.total,
    ...(can(role, 'cost.view') ? { totalStockValue: res.totalStockValue } : {}),
  };
}

export async function getProduct(db: D1Database, workspaceId: number, role: WorkspaceRole, id: number) {
  const p = await findProductById(db, workspaceId, id);
  if (!p) throw new BusinessError(404, 'Không tìm thấy sản phẩm này.');
  return serializeProduct(p, role);
}

export async function createNewProduct(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  input: CreateProductInput,
) {
  requirePermission(role, 'product.manage');
  if (input.categoryId !== null) {
    const cat = await findCategoryById(db, workspaceId, input.categoryId);
    if (!cat) throw new BusinessError(400, 'Danh mục không tồn tại.');
  }
  const sku = input.sku ? input.sku : await nextWorkspaceCode(db, workspaceId, 'SP');
  const now = new Date().toISOString();
  const id = await insertProduct(db, workspaceId, {
    sku,
    name: input.name,
    unit: input.unit,
    categoryId: input.categoryId,
    salePrice: input.salePrice,
    costPrice: input.costPrice,
    lowStockThreshold: input.lowStockThreshold,
    note: input.note,
    searchText: buildSearchText(sku, input.name),
    now,
  });
  if (id === null) throw new BusinessError(409, 'Mã SKU đã có ở sản phẩm khác.');
  return serializeProduct((await findProductById(db, workspaceId, id))!, role);
}

export async function updateProduct(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  id: number,
  input: UpdateProductInput,
) {
  requirePermission(role, 'product.manage');
  const existing = await findProductById(db, workspaceId, id);
  if (!existing) throw new BusinessError(404, 'Không tìm thấy sản phẩm này.');
  const categoryId = input.categoryId !== undefined ? input.categoryId : existing.categoryId;
  if (categoryId !== null) {
    const cat = await findCategoryById(db, workspaceId, categoryId);
    if (!cat) throw new BusinessError(400, 'Danh mục không tồn tại.');
  }
  const merged = {
    sku: input.sku ?? existing.sku,
    name: input.name ?? existing.name,
    unit: input.unit ?? existing.unit,
    categoryId,
    salePrice: input.salePrice ?? existing.salePrice,
    costPrice: input.costPrice ?? existing.costPrice,
    lowStockThreshold: input.lowStockThreshold ?? existing.lowStockThreshold,
    active: input.active ?? existing.active,
    note: input.note ?? existing.note,
  };
  const ok = await updateProductRow(db, workspaceId, id, {
    ...merged,
    searchText: buildSearchText(merged.sku, merged.name),
    now: new Date().toISOString(),
  });
  if (!ok) throw new BusinessError(409, 'Mã SKU đã có ở sản phẩm khác.');
  return serializeProduct((await findProductById(db, workspaceId, id))!, role);
}
