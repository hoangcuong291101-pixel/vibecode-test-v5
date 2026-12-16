import { describe, expect, it } from 'vitest';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { createShopScenario, send, sendJson, uniqueName } from '../../../core/tests/support/workspace-helpers';

describe('stock-movements', () => {
  it('R6: unauthenticated requests return 401', async () => {
    expect((await callApiAnonymous('/api/stock-docs')).status).toBe(401);
    expect((await callApiAnonymous('/api/stock/movements')).status).toBe(401);
  });

  it('R1 R3 R5: Receipt adds stock & updates cost; issue prevents negative; cancel reverses; CSV respects role', async () => {
    const { ws, owner, member } = await createShopScenario();

    const p1 = (
      await sendJson(
        owner,
        'POST',
        '/api/products',
        { name: 'Cà phê', unit: 'gói', salePrice: 150000, costPrice: 80000, lowStockThreshold: 5 },
        ws,
      )
    ).body;
    const p2 = (
      await sendJson(
        owner,
        'POST',
        '/api/products',
        { name: 'Trà xanh', unit: 'hộp', salePrice: 60000, costPrice: 40000, lowStockThreshold: 5 },
        ws,
      )
    ).body;

    // 1. Receipt with 2 lines -> PN-000001 and updates costPrice
    const docIn = await sendJson(
      owner,
      'POST',
      '/api/stock-docs',
      {
        type: 'in',
        reason: 'purchase',
        lines: [
          { productId: p1.id, qty: 10, unitCost: 95000 },
          { productId: p2.id, qty: 3, unitCost: 42000 },
        ],
      },
      ws,
    );
    expect(docIn.status).toBe(201);
    expect(docIn.body.code).toBe('PN-000001');

    const p1After = await sendJson(owner, 'GET', `/api/products/${p1.id}`, undefined, ws);
    expect(p1After.body.stockQty).toBe(10);
    expect(p1After.body.costPrice).toBe(95000);

    // 10. Low stock alert lists p2 (3 <= 5)
    const lowRes = await sendJson(owner, 'GET', '/api/stock/low', undefined, ws);
    expect(lowRes.status).toBe(200);
    expect(lowRes.body.lowCount).toBe(1);
    expect(lowRes.body.items[0].id).toBe(p2.id);

    // 2. Issue above stock refused with 409, changes nothing
    const badOut = await sendJson(
      owner,
      'POST',
      '/api/stock-docs',
      {
        type: 'out',
        reason: 'damaged',
        lines: [{ productId: p2.id, qty: 4 }],
      },
      ws,
    );
    expect(badOut.status).toBe(409);
    expect(String(badOut.body.error)).toContain('Không đủ hàng');

    // 6 & 7. Member can create purchase receipt, sees no cost, gets 403 on out/cancel
    const mIn = await sendJson(
      member,
      'POST',
      '/api/stock-docs',
      { type: 'in', reason: 'purchase', lines: [{ productId: p2.id, qty: 2 }] },
      ws,
    );
    expect(mIn.status).toBe(201);
    expect(mIn.body.totalCost).toBeUndefined();

    const mOut = await sendJson(
      member,
      'POST',
      '/api/stock-docs',
      { type: 'out', reason: 'damaged', lines: [{ productId: p2.id, qty: 1 }] },
      ws,
    );
    expect(mOut.status).toBe(403);

    const mCancel = await sendJson(member, 'POST', `/api/stock-docs/${docIn.body.id}/cancel`, {}, ws);
    expect(mCancel.status).toBe(403);

    // 3. Owner cancels receipt -> stock returns, cancelling twice gives 409
    const cancel1 = await sendJson(owner, 'POST', `/api/stock-docs/${docIn.body.id}/cancel`, {}, ws);
    expect(cancel1.status).toBe(200);
    expect(cancel1.body.status).toBe('cancelled');
    const cancel2 = await sendJson(owner, 'POST', `/api/stock-docs/${docIn.body.id}/cancel`, {}, ws);
    expect(cancel2.status).toBe(409);

    // CSV export BOM and role columns
    const csvOwner = await send(owner, 'GET', '/api/stock/export.csv', undefined, ws);
    expect(csvOwner.status).toBe(200);
    const ownerBytes = new Uint8Array(await csvOwner.arrayBuffer());
    expect(ownerBytes[0]).toBe(0xef);
    expect(ownerBytes[1]).toBe(0xbb);
    expect(ownerBytes[2]).toBe(0xbf);
    const ownerText = new TextDecoder().decode(ownerBytes);
    expect(ownerText).toContain('Giá nhập');

    const csvMember = await send(member, 'GET', '/api/stock/export.csv', undefined, ws);
    const memberText = await csvMember.text();
    expect(memberText).not.toContain('Giá nhập');

    // 8. Another workspace's doc is 404
    const other = uniqueName('o');
    const ws2 = (await sendJson(other, 'POST', '/api/workspaces', { name: 'Kho 2' })).body.id;
    const foreign = await sendJson(other, 'GET', `/api/stock-docs/${docIn.body.id}`, undefined, ws2);
    expect(foreign.status).toBe(404);
  });

  it('R3 R5: lists stock-docs & movements with filters, hides cost from member, and blocks cancelling stock-in when goods already sold', async () => {
    const { ws, owner, member } = await createShopScenario();

    const p1 = (
      await sendJson(
        owner,
        'POST',
        '/api/products',
        { name: 'Bánh gạo', unit: 'gói', salePrice: 30000, costPrice: 18000 },
        ws,
      )
    ).body;

    const docIn = (
      await sendJson(
        owner,
        'POST',
        '/api/stock-docs',
        { type: 'in', reason: 'purchase', lines: [{ productId: p1.id, qty: 5, unitCost: 18000 }] },
        ws,
      )
    ).body;

    // Sell 2 units -> remaining stock = 3
    await sendJson(member, 'POST', '/api/orders', { lines: [{ productId: p1.id, qty: 2 }], paymentMethod: 'cash' }, ws);

    // Cancelling docIn (5 units) would make stock negative (3 - 5 = -2) -> 409
    const cancelBlocked = await sendJson(owner, 'POST', `/api/stock-docs/${docIn.id}/cancel`, {}, ws);
    expect(cancelBlocked.status).toBe(409);
    expect(String(cancelBlocked.body.error)).toContain('Không đủ hàng:');

    // GET /api/stock-docs with type filter & GET /api/stock-docs/:id RBAC
    const docsRes = await sendJson(owner, 'GET', '/api/stock-docs?type=in', undefined, ws);
    expect(docsRes.status).toBe(200);
    expect(docsRes.body.items).toHaveLength(1);

    const docOwner = await sendJson(owner, 'GET', `/api/stock-docs/${docIn.id}`, undefined, ws);
    expect(docOwner.body.totalCost).toBe(90000);
    const docMember = await sendJson(member, 'GET', `/api/stock-docs/${docIn.id}`, undefined, ws);
    expect(docMember.body.totalCost).toBeUndefined();

    // GET /api/stock/movements
    const movs = await sendJson(owner, 'GET', `/api/stock/movements?productId=${p1.id}`, undefined, ws);
    expect(movs.status).toBe(200);
    expect((movs.body.items as unknown[]).length).toBeGreaterThanOrEqual(2);
  });
});
