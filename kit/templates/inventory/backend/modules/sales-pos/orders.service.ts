import { BusinessError } from '../../core/errors';
import { can, requirePermission } from '../../core/helpers/shop-roles';
import type { WorkspaceRole } from '../../core/helpers/shop-roles';
import { allocateDiscount } from './allocate-discount';
import { normalise } from '../../core/utils/text';
import type { CreateOrderInput } from './orders.schema';
import { findCustomerById } from './customers.repo';
import { findProductById } from '../product-catalog/index';
import { cancelOrderAtomic, findOrderById, insertOrderAtomic, listOrders } from './orders.repo';
import type { OrderDetail, OrderItem, OrderLineDetail } from './orders.repo';

function serializeOrderItem(item: OrderItem, role: WorkspaceRole) {
  if (can(role, 'cost.view')) return item;
  const { costTotal: _c, grossProfit: _g, ...rest } = item;
  return rest;
}

function serializeOrderDetail(order: OrderDetail, role: WorkspaceRole) {
  if (can(role, 'cost.view')) return order;
  const { costTotal: _c, grossProfit: _g, lines, ...rest } = order;
  return {
    ...rest,
    lines: lines.map(({ unitCost: _u, ...l }) => l),
  };
}

export async function listAllOrders(
  db: D1Database,
  workspaceId: number,
  role: WorkspaceRole,
  opts: { status?: 'done' | 'cancelled'; q?: string; customerId?: number; from?: string; to?: string; page: number },
) {
  const res = await listOrders(db, workspaceId, {
    ...opts,
    q: opts.q ? normalise(opts.q.trim()) : '',
    pageSize: 20,
  });
  return {
    items: res.items.map((i) => serializeOrderItem(i, role)),
    page: opts.page,
    pageSize: 20,
    total: res.total,
    sumTotal: res.sumTotal,
  };
}

export async function getOrder(db: D1Database, workspaceId: number, role: WorkspaceRole, id: number) {
  const order = await findOrderById(db, workspaceId, id);
  if (!order) throw new BusinessError(404, 'Không tìm thấy đơn hàng này.');
  return serializeOrderDetail(order, role);
}

export async function createOrder(
  db: D1Database,
  workspaceId: number,
  userId: number,
  role: WorkspaceRole,
  input: CreateOrderInput,
) {
  let customerName = '';
  let customerPhone = '';
  if (input.customerId !== null) {
    const cust = await findCustomerById(db, workspaceId, input.customerId);
    if (!cust) throw new BusinessError(400, 'Khách hàng không tồn tại.');
    customerName = cust.name;
    customerPhone = cust.phone;
  }

  const rawLines: Array<{
    productId: number;
    sku: string;
    name: string;
    unit: string;
    qty: number;
    unitPrice: number;
    unitCost: number;
    lineTotal: number;
  }> = [];
  let subtotal = 0;
  let costTotal = 0;

  for (const line of input.lines) {
    const p = await findProductById(db, workspaceId, line.productId);
    if (!p || !p.active) {
      throw new BusinessError(400, 'Sản phẩm không tồn tại hoặc đã ngừng bán.');
    }
    const lineTotal = line.qty * p.salePrice;
    subtotal += lineTotal;
    costTotal += line.qty * p.costPrice;
    rawLines.push({
      productId: p.id,
      sku: p.sku,
      name: p.name,
      unit: p.unit,
      qty: line.qty,
      unitPrice: p.salePrice,
      unitCost: p.costPrice,
      lineTotal,
    });
  }

  if (input.discount > subtotal) {
    throw new BusinessError(400, 'Giảm giá không được lớn hơn tổng tiền hàng.');
  }

  const discounts = allocateDiscount(
    rawLines.map((l) => l.lineTotal),
    input.discount,
  );
  const lines: OrderLineDetail[] = rawLines.map((l, idx) => ({
    ...l,
    lineDiscount: discounts[idx] ?? 0,
  }));

  const searchText = normalise(`${customerName} ${customerPhone} ${input.note}`);
  const id = await insertOrderAtomic(db, {
    workspaceId,
    subtotal,
    discount: input.discount,
    total: subtotal - input.discount,
    costTotal,
    paymentMethod: input.paymentMethod,
    customerId: input.customerId,
    customerName,
    customerPhone,
    note: input.note,
    searchText,
    userId,
    now: new Date().toISOString(),
    lines,
  });

  // Update search_text to include generated code
  const created = await findOrderById(db, workspaceId, id);
  if (created) {
    await db
      .prepare('UPDATE sales_orders SET search_text = ? WHERE id = ?')
      .bind(normalise(`${created.code} ${customerName} ${customerPhone} ${input.note}`), id)
      .run();
  }

  return serializeOrderDetail(created!, role);
}

export async function cancelOrder(
  db: D1Database,
  workspaceId: number,
  userId: number,
  role: WorkspaceRole,
  id: number,
  reason: string,
) {
  requirePermission(role, 'order.cancel');
  const order = await findOrderById(db, workspaceId, id);
  if (!order) throw new BusinessError(404, 'Không tìm thấy đơn hàng này.');
  if (order.status === 'cancelled') throw new BusinessError(409, 'Đơn hàng này đã huỷ.');

  await cancelOrderAtomic(db, workspaceId, order, userId, reason, new Date().toISOString());
  return serializeOrderDetail((await findOrderById(db, workspaceId, id))!, role);
}
