import { BusinessError } from '../../core/errors';
import { can, requirePermission } from '../../core/helpers/shop-roles';
import type { WorkspaceRole } from '../../core/helpers/shop-roles';
import type { CreateStockDocInput } from './stock.schema';
import { findProductById } from '../product-catalog/index';
import { findSupplierById } from '../product-catalog/index';
import { buildCsv } from '../../core/lib/csv';
import {
  cancelStockDocAtomic,
  findStockDocById,
  insertStockDocAtomic,
  listAllProductsForCsv,
  listLowStockProducts,
  listStockDocs,
  listStockMovements,
} from './stock.repo';
import type { StockDocDetail, StockDocItem } from './stock.repo';

function serializeDocItem(item: StockDocItem, role: WorkspaceRole) {
  if (can(role, 'cost.view')) return item;
  const { totalCost: _omitted, ...rest } = item;
  return rest;
}

function serializeDocDetail(doc: StockDocDetail, role: WorkspaceRole) {
  if (can(role, 'cost.view')) return doc;
  const { totalCost: _omitted, lines, ...rest } = doc;
  return {
    ...rest,
    lines: lines.map(({ unitCost: _u, ...l }) => l),
  };
}

export async function listDocs(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  opts: { type?: 'in' | 'out'; status?: 'done' | 'cancelled'; q?: string; from?: string; to?: string; page: number },
) {
  const res = await listStockDocs(db, workspaceId, { ...opts, pageSize: 20 });
  return {
    items: res.items.map((i) => serializeDocItem(i, role)),
    page: opts.page,
    pageSize: 20,
    total: res.total,
  };
}

export async function getDoc(db: D1Database, workspaceId: number, role: WorkspaceRole, id: number) {
  const doc = await findStockDocById(db, workspaceId, id);
  if (!doc) throw new BusinessError(404, 'Không tìm thấy phiếu này.');
  return serializeDocDetail(doc, role);
}

export async function createDoc(
  db: D1Database,
  workspaceId: number,
  userId: number,
  role: WorkspaceRole,
  input: CreateStockDocInput,
) {
  if (role !== 'owner' && !(input.type === 'in' && input.reason === 'purchase')) {
    throw new BusinessError(403, 'Bạn không có quyền làm việc này.');
  }
  if (input.supplierId) {
    const sup = await findSupplierById(db, workspaceId, input.supplierId);
    if (!sup) throw new BusinessError(400, 'Nhà cung cấp không tồn tại.');
  }

  const resolvedLines: Array<{ productId: number; qty: number; unitCost: number }> = [];
  let totalCost = 0;

  for (const line of input.lines) {
    const p = await findProductById(db, workspaceId, line.productId);
    if (!p || !p.active) {
      throw new BusinessError(400, 'Sản phẩm không tồn tại hoặc đã ngừng bán.');
    }
    const unitCost =
      input.type === 'in' && input.reason === 'purchase' && line.unitCost !== undefined && line.unitCost !== null
        ? line.unitCost
        : p.costPrice;
    totalCost += line.qty * unitCost;
    resolvedLines.push({ productId: line.productId, qty: line.qty, unitCost });
  }

  const id = await insertStockDocAtomic(db, {
    workspaceId,
    type: input.type,
    reason: input.reason,
    supplierId: input.supplierId ?? null,
    note: input.note,
    totalCost,
    userId,
    now: new Date().toISOString(),
    lines: resolvedLines,
  });

  const created = await findStockDocById(db, workspaceId, id);
  return serializeDocDetail(created!, role);
}

export async function cancelDoc(
  db: D1Database,
  workspaceId: number,
  userId: number,
  role: WorkspaceRole,
  id: number,
  reason: string,
) {
  requirePermission(role, 'stock.cancel');
  const doc = await findStockDocById(db, workspaceId, id);
  if (!doc) throw new BusinessError(404, 'Không tìm thấy phiếu này.');
  if (doc.status === 'cancelled') throw new BusinessError(409, 'Phiếu này đã huỷ.');

  await cancelStockDocAtomic(db, workspaceId, doc, userId, reason, new Date().toISOString());
  const updated = await findStockDocById(db, workspaceId, id);
  return serializeDocDetail(updated!, role);
}

export async function listMovements(
  db: D1Database,
  workspaceId: number,
  opts: { productId?: number; from?: string; to?: string; page: number },
) {
  const res = await listStockMovements(db, workspaceId, { ...opts, pageSize: 20 });
  return { items: res.items, page: opts.page, pageSize: 20, total: res.total };
}

export async function getLowStock(db: D1Database, workspaceId: number) {
  return listLowStockProducts(db, workspaceId);
}

export async function exportStockCsv(db: D1Database, workspaceId: number, role: WorkspaceRole): Promise<string> {
  const rows = await listAllProductsForCsv(db, workspaceId);
  const canCost = can(role, 'cost.view');
  const headers = canCost
    ? ['SKU', 'Tên sản phẩm', 'Danh mục', 'Đơn vị', 'Tồn kho', 'Ngưỡng sắp hết', 'Giá nhập', 'Giá trị tồn', 'Giá bán']
    : ['SKU', 'Tên sản phẩm', 'Danh mục', 'Đơn vị', 'Tồn kho', 'Ngưỡng sắp hết', 'Giá bán'];

  const dataRows = rows.map((r) =>
    canCost
      ? [
          r.sku,
          r.name,
          r.category_name,
          r.unit,
          r.stock_qty,
          r.low_stock_threshold,
          r.cost_price,
          r.stock_qty * r.cost_price,
          r.sale_price,
        ]
      : [r.sku, r.name, r.category_name, r.unit, r.stock_qty, r.low_stock_threshold, r.sale_price],
  );
  return buildCsv(headers, dataRows);
}
