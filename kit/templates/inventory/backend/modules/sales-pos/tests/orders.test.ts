import { describe, expect, it } from 'vitest';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { createShopScenario, sendJson, uniqueName } from '../../../core/tests/support/workspace-helpers';

describe('sales-order', () => {
  it('R6: unauthenticated requests return 401', async () => {
    expect((await callApiAnonymous('/api/orders')).status).toBe(401);
  });

  it('R1 R3 R4: Creates order, deducts stock, splits discount, links customer stats, cancels & restores stock', async () => {
    const { ws, owner, member } = await createShopScenario();

    const p1 = (
      await sendJson(
        owner,
        'POST',
        '/api/products',
        { name: 'Cà phê', unit: 'gói', salePrice: 100000, costPrice: 60000 },
        ws,
      )
    ).body;
    const p2 = (
      await sendJson(
        owner,
        'POST',
        '/api/products',
        { name: 'Trà đào', unit: 'hộp', salePrice: 50000, costPrice: 30000 },
        ws,
      )
    ).body;

    await sendJson(
      owner,
      'POST',
      '/api/stock-docs',
      {
        type: 'in',
        reason: 'purchase',
        lines: [
          { productId: p1.id, qty: 5, unitCost: 60000 },
          { productId: p2.id, qty: 4, unitCost: 30000 },
        ],
      },
      ws,
    );

    const cust = (
      await sendJson(member, 'POST', '/api/customers', { name: 'Chị Hoa', phone: '0912345678' }, ws)
    ).body;

    // 1 & 11 & 13. Member creates order with customer & discount -> DH-000001
    const order = await sendJson(
      member,
      'POST',
      '/api/orders',
      {
        lines: [
          { productId: p1.id, qty: 2 },
          { productId: p2.id, qty: 1 },
        ],
        discount: 25000,
        paymentMethod: 'cash',
        customerId: cust.id,
      },
      ws,
    );
    expect(order.status).toBe(201);
    expect(order.body.code).toBe('DH-000001');
    expect(order.body.subtotal).toBe(250000);
    expect(order.body.total).toBe(225000);
    expect(order.body.customerName).toBe('Chị Hoa');
    expect(order.body.grossProfit).toBeUndefined();

    // 2. Stock above available -> 409
    const short = await sendJson(
      member,
      'POST',
      '/api/orders',
      { lines: [{ productId: p1.id, qty: 10 }], paymentMethod: 'cash' },
      ws,
    );
    expect(short.status).toBe(409);

    // 4. Discount > subtotal -> 400
    const badDisc = await sendJson(
      member,
      'POST',
      '/api/orders',
      { lines: [{ productId: p2.id, qty: 1 }], discount: 999999, paymentMethod: 'cash' },
      ws,
    );
    expect(badDisc.status).toBe(400);
    expect(badDisc.body.error).toBe('Giảm giá không được lớn hơn tổng tiền hàng.');

    // Customer stats updated; cannot delete customer with orders (409)
    const custDetail = await sendJson(owner, 'GET', `/api/customers/${cust.id}`, undefined, ws);
    expect(custDetail.body.orderCount).toBe(1);
    expect(custDetail.body.totalSpent).toBe(225000);

    const delCust = await sendJson(owner, 'DELETE', `/api/customers/${cust.id}`, undefined, ws);
    expect(delCust.status).toBe(409);

    // 5. Member cannot cancel (403); Owner cancels -> restores stock & lowers spent
    const mCancel = await sendJson(member, 'POST', `/api/orders/${order.body.id}/cancel`, { reason: 'Nhầm' }, ws);
    expect(mCancel.status).toBe(403);

    const oCancel = await sendJson(owner, 'POST', `/api/orders/${order.body.id}/cancel`, { reason: 'Khách đổi ý' }, ws);
    expect(oCancel.status).toBe(200);
    expect(oCancel.body.status).toBe('cancelled');

    const p1After = await sendJson(owner, 'GET', `/api/products/${p1.id}`, undefined, ws);
    expect(p1After.body.stockQty).toBe(5);

    const custAfter = await sendJson(owner, 'GET', `/api/customers/${cust.id}`, undefined, ws);
    expect(custAfter.body.orderCount).toBe(0);
    expect(custAfter.body.totalSpent).toBe(0);

    // Cancelling an already-cancelled order -> 409
    const reCancel = await sendJson(owner, 'POST', `/api/orders/${order.body.id}/cancel`, { reason: 'Lần 2' }, ws);
    expect(reCancel.status).toBe(409);
    expect(reCancel.body.error).toBe('Đơn hàng này đã huỷ.');
  });

  it('R1 R2 R3: filters orders, hides cost/profit from member on GET /:id, rejects inactive products, and allocates lineDiscount', async () => {
    const { ws, owner, member } = await createShopScenario();

    const p1 = (
      await sendJson(
        owner,
        'POST',
        '/api/products',
        { name: 'Cà phê', unit: 'gói', salePrice: 100000, costPrice: 60000 },
        ws,
      )
    ).body;
    const p2 = (
      await sendJson(
        owner,
        'POST',
        '/api/products',
        { name: 'Trà đào', unit: 'hộp', salePrice: 50000, costPrice: 30000 },
        ws,
      )
    ).body;
    const pInactive = (
      await sendJson(
        owner,
        'POST',
        '/api/products',
        { name: 'Ngừng bán', unit: 'cái', salePrice: 10000 },
        ws,
      )
    ).body;
    await sendJson(owner, 'PATCH', `/api/products/${pInactive.id}`, { active: false }, ws);

    await sendJson(
      owner,
      'POST',
      '/api/stock-docs',
      {
        type: 'in',
        reason: 'purchase',
        lines: [
          { productId: p1.id, qty: 10, unitCost: 60000 },
          { productId: p2.id, qty: 10, unitCost: 30000 },
        ],
      },
      ws,
    );

    // Selling inactive product -> 400
    const inactiveRes = await sendJson(
      member,
      'POST',
      '/api/orders',
      { lines: [{ productId: pInactive.id, qty: 1 }], paymentMethod: 'cash' },
      ws,
    );
    expect(inactiveRes.status).toBe(400);
    expect(inactiveRes.body.error).toBe('Sản phẩm không tồn tại hoặc đã ngừng bán.');

    const cust = (await sendJson(member, 'POST', '/api/customers', { name: 'Anh Minh', phone: '0908111222' }, ws)).body;

    // 10% of (100000 + 50000) = 15000 -> allocated 10000 & 5000
    const o1 = (
      await sendJson(
        member,
        'POST',
        '/api/orders',
        {
          lines: [
            { productId: p1.id, qty: 1 },
            { productId: p2.id, qty: 1 },
          ],
          discount: 15000,
          paymentMethod: 'transfer',
          customerId: cust.id,
        },
        ws,
      )
    ).body;
    const o2 = (
      await sendJson(
        owner,
        'POST',
        '/api/orders',
        { lines: [{ productId: p2.id, qty: 1 }], paymentMethod: 'cash' },
        ws,
      )
    ).body;
    await sendJson(owner, 'POST', `/api/orders/${o2.id}/cancel`, { reason: 'Test' }, ws);

    // Owner GET /api/orders/:id sees costTotal, grossProfit, unitCost, lineDiscount
    const ownerDetail = await sendJson(owner, 'GET', `/api/orders/${o1.id}`, undefined, ws);
    expect(ownerDetail.status).toBe(200);
    expect(ownerDetail.body.costTotal).toBe(90000);
    expect(ownerDetail.body.grossProfit).toBe(45000);
    const ownerLines = ownerDetail.body.lines as Array<{ lineDiscount: number; unitCost?: number }>;
    expect(ownerLines[0].lineDiscount).toBe(10000);
    expect(ownerLines[1].lineDiscount).toBe(5000);
    expect(ownerLines[0].unitCost).toBe(60000);

    // Member GET /api/orders/:id hides costTotal, grossProfit, unitCost
    const memberDetail = await sendJson(member, 'GET', `/api/orders/${o1.id}`, undefined, ws);
    expect(memberDetail.status).toBe(200);
    expect(memberDetail.body.costTotal).toBeUndefined();
    expect(memberDetail.body.grossProfit).toBeUndefined();
    const memberLines = memberDetail.body.lines as Array<{ unitCost?: number }>;
    expect(memberLines[0].unitCost).toBeUndefined();

    // Filters on GET /api/orders
    const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const byCust = await sendJson(owner, 'GET', `/api/orders?customerId=${cust.id}`, undefined, ws);
    expect(byCust.body.items).toHaveLength(1);

    const byStatus = await sendJson(owner, 'GET', '/api/orders?status=cancelled', undefined, ws);
    expect(byStatus.body.items).toHaveLength(1);
    expect(byStatus.body.items[0].id).toBe(o2.id);

    const byDate = await sendJson(owner, 'GET', `/api/orders?from=${today}&to=${today}&status=done`, undefined, ws);
    expect(byDate.body.items).toHaveLength(1);
    expect(byDate.body.sumTotal).toBe(135000);

    // Cross-workspace 404
    const other = uniqueName('other');
    const ws2 = (await sendJson(other, 'POST', '/api/workspaces', { name: 'Shop 2' })).body.id;
    expect((await sendJson(other, 'GET', `/api/orders/${o1.id}`, undefined, ws2)).status).toBe(404);
  });
});
