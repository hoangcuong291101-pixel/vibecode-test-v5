import { BusinessError } from '../../core/errors';
import { can, requirePermission } from '../../core/helpers/shop-roles';
import type { WorkspaceRole } from '../../core/helpers/shop-roles';
import type {
  AddStockCountLinesInput,
  CreateStockCountInput,
  SaveStockCountLinesInput,
} from './stock.schema';
import { findCategoryById } from '../product-catalog/index';
import {
  addLinesToStockCount,
  balanceStockCountAtomic,
  cancelStockCountRow,
  deleteStockCountLine,
  findStockCountById,
  insertStockCount,
  listStockCounts,
  saveCountedQuantities,
  updateStockCountNote,
} from './stock-counts.repo';
import type { StockCountDetail, StockCountItem } from './stock-counts.repo';

function serializeItem(item: StockCountItem, role: WorkspaceRole) {
  if (can(role, 'cost.view')) return item;
  const { diffValue: _omitted, ...rest } = item;
  return rest;
}

function serializeDetail(detail: StockCountDetail, role: WorkspaceRole) {
  if (can(role, 'cost.view')) return detail;
  const { diffValue: _omitted, lines, ...rest } = detail;
  return {
    ...rest,
    lines: lines.map(({ unitCost: _u, diffValue: _d, ...l }) => l),
  };
}

async function resolveActiveProductIds(
  db: D1Database,
  workspaceId: number,
  opts: { scope: 'category' | 'all' | 'none'; categoryId?: number | null; productIds?: number[] },
): Promise<number[]> {
  if (opts.scope === 'none' && !opts.productIds) return [];
  if (opts.productIds) {
    if (opts.productIds.length === 0) return [];
    const placeholders = opts.productIds.map(() => '?').join(',');
    const rows = await db
      .prepare(`SELECT id FROM products WHERE workspace_id = ? AND active = 1 AND id IN (${placeholders})`)
      .bind(workspaceId, ...opts.productIds)
      .all<{ id: number }>();
    return rows.results.map((r) => r.id);
  }
  if (opts.scope === 'category' && opts.categoryId) {
    const rows = await db
      .prepare('SELECT id FROM products WHERE workspace_id = ? AND active = 1 AND category_id = ? ORDER BY id ASC LIMIT 500')
      .bind(workspaceId, opts.categoryId)
      .all<{ id: number }>();
    return rows.results.map((r) => r.id);
  }
  const rows = await db
    .prepare('SELECT id FROM products WHERE workspace_id = ? AND active = 1 ORDER BY id ASC LIMIT 500')
    .bind(workspaceId)
    .all<{ id: number }>();
  return rows.results.map((r) => r.id);
}

export async function listCounts(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  opts: { status?: 'draft' | 'balanced' | 'cancelled'; page: number },
) {
  const res = await listStockCounts(db, workspaceId, { ...opts, pageSize: 20 });
  return {
    items: res.items.map((i) => serializeItem(i, role)),
    page: opts.page,
    pageSize: 20,
    total: res.total,
  };
}

export async function getCount(db: D1Database, workspaceId: number, role: WorkspaceRole, id: number) {
  const detail = await findStockCountById(db, workspaceId, id);
  if (!detail) throw new BusinessError(404, 'Không tìm thấy phiếu kiểm này.');
  return serializeDetail(detail, role);
}

export async function createCount(
  db: D1Database,
  workspaceId: number,
  userId: number,
  role: WorkspaceRole,
  input: CreateStockCountInput,
) {
  if (input.scope === 'category' && input.categoryId) {
    const cat = await findCategoryById(db, workspaceId, input.categoryId);
    if (!cat) throw new BusinessError(400, 'Danh mục không tồn tại.');
  }
  const productIds = await resolveActiveProductIds(db, workspaceId, {
    scope: input.scope,
    categoryId: input.categoryId,
  });
  const id = await insertStockCount(db, workspaceId, userId, input.note, productIds, new Date().toISOString());
  return serializeDetail((await findStockCountById(db, workspaceId, id))!, role);
}

async function requireDraftCount(db: D1Database, workspaceId: number, id: number): Promise<StockCountDetail> {
  const detail = await findStockCountById(db, workspaceId, id);
  if (!detail) throw new BusinessError(404, 'Không tìm thấy phiếu kiểm này.');
  if (detail.status !== 'draft') throw new BusinessError(409, 'Phiếu kiểm đã chốt, không sửa được.');
  return detail;
}

export async function updateCountNote(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  id: number,
  note: string,
) {
  await requireDraftCount(db, workspaceId, id);
  await updateStockCountNote(db, id, note, new Date().toISOString());
  return serializeDetail((await findStockCountById(db, workspaceId, id))!, role);
}

export async function addLines(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  id: number,
  input: AddStockCountLinesInput,
) {
  const count = await requireDraftCount(db, workspaceId, id);
  let productIds: number[] = [];
  if (input.productIds) {
    productIds = await resolveActiveProductIds(db, workspaceId, { scope: 'none', productIds: input.productIds });
  } else if (input.categoryId) {
    const cat = await findCategoryById(db, workspaceId, input.categoryId);
    if (!cat) throw new BusinessError(400, 'Danh mục không tồn tại.');
    productIds = await resolveActiveProductIds(db, workspaceId, { scope: 'category', categoryId: input.categoryId });
  } else if (input.all) {
    productIds = await resolveActiveProductIds(db, workspaceId, { scope: 'all' });
  }

  const existingIds = new Set(count.lines.map((l) => l.productId));
  const toAdd = productIds.filter((pid) => !existingIds.has(pid));
  if (count.lines.length + toAdd.length > 500) {
    throw new BusinessError(400, 'Một phiếu kiểm tối đa 500 sản phẩm.');
  }
  if (toAdd.length > 0) {
    await addLinesToStockCount(db, id, toAdd, new Date().toISOString());
  }
  return serializeDetail((await findStockCountById(db, workspaceId, id))!, role);
}

export async function saveLines(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  id: number,
  input: SaveStockCountLinesInput,
) {
  const count = await requireDraftCount(db, workspaceId, id);
  const existingIds = new Set(count.lines.map((l) => l.productId));
  for (const item of input.items) {
    if (!existingIds.has(item.productId)) {
      throw new BusinessError(400, 'Sản phẩm không có trong phiếu kiểm.');
    }
  }
  await saveCountedQuantities(db, id, input.items, new Date().toISOString());
  return serializeDetail((await findStockCountById(db, workspaceId, id))!, role);
}

export async function removeLine(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  id: number,
  productId: number,
) {
  await requireDraftCount(db, workspaceId, id);
  await deleteStockCountLine(db, id, productId);
  return serializeDetail((await findStockCountById(db, workspaceId, id))!, role);
}

export async function balanceCount(
  db: D1Database,
  workspaceId: number,
  userId: number,
  role: WorkspaceRole,
  id: number,
) {
  requirePermission(role, 'count.balance');
  const count = await requireDraftCount(db, workspaceId, id);
  await balanceStockCountAtomic(db, workspaceId, count, userId, new Date().toISOString());
  return serializeDetail((await findStockCountById(db, workspaceId, id))!, role);
}

export async function cancelCount(
  db: D1Database,
  workspaceId: number,
  userId: number,
  role: WorkspaceRole,
  id: number,
) {
  requirePermission(role, 'count.cancel');
  await requireDraftCount(db, workspaceId, id);
  await cancelStockCountRow(db, id, userId, new Date().toISOString());
  return serializeDetail((await findStockCountById(db, workspaceId, id))!, role);
}
