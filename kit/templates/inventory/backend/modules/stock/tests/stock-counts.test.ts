import { describe, expect, it } from 'vitest';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { createShopScenario, sendJson, uniqueName } from '../../../core/tests/support/workspace-helpers';

describe('stock-count', () => {
  it('R6: unauthenticated requests return 401', async () => {
    expect((await callApiAnonymous('/api/stock-counts')).status).toBe(401);
  });

  it('R2 R3: Create count sheet, save counts, balance creates adjust_up & adjust_down, member cannot balance', async () => {
    const { ws, owner, member } = await createShopScenario();

    const cat = (await sendJson(owner, 'POST', '/api/categories', { name: 'Đồ uống' }, ws)).body;
    const p1 = (
      await sendJson(owner, 'POST', '/api/products', { name: 'Nước cam', unit: 'chai', categoryId: cat.id, salePrice: 20000, costPrice: 12000 }, ws)
    ).body;
    const p2 = (
      await sendJson(owner, 'POST', '/api/products', { name: 'Trà sữa', unit: 'ly', categoryId: cat.id, salePrice: 30000, costPrice: 15000 }, ws)
    ).body;

    // Seed initial stock: p1 = 10, p2 = 5
    await sendJson(
      owner,
      'POST',
      '/api/stock-docs',
      {
        type: 'in',
        reason: 'purchase',
        lines: [
          { productId: p1.id, qty: 10, unitCost: 12000 },
          { productId: p2.id, qty: 5, unitCost: 15000 },
        ],
      },
      ws,
    );

    // 1. Member creates sheet by category -> KK-000001
    const count = await sendJson(
      member,
      'POST',
      '/api/stock-counts',
      { note: 'Kiểm cuối ngày', scope: 'category', categoryId: cat.id },
      ws,
    );
    expect(count.status).toBe(201);
    expect(count.body.code).toBe('KK-000001');
    expect(count.body.lines).toHaveLength(2);
    expect(count.body.diffValue).toBeUndefined();

    // 2. Member saves countedQty: p1 = 12 (+2), p2 = 3 (-2)
    const saved = await sendJson(
      member,
      'PUT',
      `/api/stock-counts/${count.body.id}/lines`,
      {
        items: [
          { productId: p1.id, countedQty: 12 },
          { productId: p2.id, countedQty: 3 },
        ],
      },
      ws,
    );
    expect(saved.status).toBe(200);
    expect(saved.body.plusQty).toBe(2);
    expect(saved.body.minusQty).toBe(2);

    // 6. Member cannot balance (403)
    const mBal = await sendJson(member, 'POST', `/api/stock-counts/${count.body.id}/balance`, {}, ws);
    expect(mBal.status).toBe(403);

    // 3. Owner balances -> creates inDoc (PN-000002) & outDoc (PX-000001)
    const bal = await sendJson(owner, 'POST', `/api/stock-counts/${count.body.id}/balance`, {}, ws);
    expect(bal.status).toBe(200);
    expect(bal.body.status).toBe('balanced');
    expect(bal.body.inDoc).not.toBeNull();
    expect(bal.body.outDoc).not.toBeNull();

    const p1After = await sendJson(owner, 'GET', `/api/products/${p1.id}`, undefined, ws);
    const p2After = await sendJson(owner, 'GET', `/api/products/${p2.id}`, undefined, ws);
    expect(p1After.body.stockQty).toBe(12);
    expect(p2After.body.stockQty).toBe(3);

    // 5. Balanced sheet refuses further edits with 409
    const editAfter = await sendJson(
      owner,
      'PUT',
      `/api/stock-counts/${count.body.id}/lines`,
      { items: [{ productId: p1.id, countedQty: 15 }] },
      ws,
    );
    expect(editAfter.status).toBe(409);
  });

  it('R2 R3: supports GET list/detail, PATCH note, POST/DELETE lines, cancel, skip null, all-matched, live stock change, and RBAC', async () => {
    const { ws, owner, member } = await createShopScenario();

    const p1 = (
      await sendJson(owner, 'POST', '/api/products', { name: 'Sữa tươi', unit: 'hộp', salePrice: 10000, costPrice: 7000 }, ws)
    ).body;
    const p2 = (
      await sendJson(owner, 'POST', '/api/products', { name: 'Bánh mì', unit: 'ổ', salePrice: 15000, costPrice: 9000 }, ws)
    ).body;
    const p3 = (
      await sendJson(owner, 'POST', '/api/products', { name: 'Nước suối', unit: 'chai', salePrice: 5000, costPrice: 2000 }, ws)
    ).body;

    await sendJson(
      owner,
      'POST',
      '/api/stock-docs',
      {
        type: 'in',
        reason: 'purchase',
        lines: [
          { productId: p1.id, qty: 10, unitCost: 7000 },
          { productId: p2.id, qty: 5, unitCost: 9000 },
          { productId: p3.id, qty: 8, unitCost: 2000 },
        ],
      },
      ws,
    );

    // Create empty sheet (scope: 'none'), add lines, remove one line, update note
    const sc1 = (await sendJson(member, 'POST', '/api/stock-counts', { scope: 'none', note: 'Nháp 1' }, ws)).body;
    expect(sc1.lines).toHaveLength(0);

    const updNote = await sendJson(member, 'PATCH', `/api/stock-counts/${sc1.id}`, { note: 'Kiểm quầy' }, ws);
    expect(updNote.status).toBe(200);
    expect(updNote.body.note).toBe('Kiểm quầy');

    const added = await sendJson(member, 'POST', `/api/stock-counts/${sc1.id}/lines`, { productIds: [p1.id, p2.id, p3.id] }, ws);
    expect(added.status).toBe(200);
    expect(added.body.lines).toHaveLength(3);

    const removed = await sendJson(member, 'DELETE', `/api/stock-counts/${sc1.id}/lines/${p3.id}`, undefined, ws);
    expect(removed.status).toBe(200);
    expect(removed.body.lines).toHaveLength(2);

    // Member GET detail hides diffValue & unitCost; Owner sees them
    const mDetail = await sendJson(member, 'GET', `/api/stock-counts/${sc1.id}`, undefined, ws);
    expect(mDetail.body.diffValue).toBeUndefined();
    expect((mDetail.body.lines as Array<{ unitCost?: number }>)[0].unitCost).toBeUndefined();

    const oDetail = await sendJson(owner, 'GET', `/api/stock-counts/${sc1.id}`, undefined, ws);
    expect(oDetail.body.diffValue).toBe(0);
    const sLine = (oDetail.body.lines as Array<{ productId: number; unitCost?: number }>).find(
      (l) => l.productId === p1.id,
    );
    expect(sLine?.unitCost).toBe(7000);

    // Stock changes between create & reconcile: sell 2 of p1 -> live stock becomes 8
    await sendJson(member, 'POST', '/api/orders', { lines: [{ productId: p1.id, qty: 2 }], paymentMethod: 'cash' }, ws);

    // Count p1 = 8 (matches live stock 8!), leave p2 = null (skipped!)
    await sendJson(
      member,
      'PUT',
      `/api/stock-counts/${sc1.id}/lines`,
      { items: [{ productId: p1.id, countedQty: 8 }] },
      ws,
    );

    const balMatched = await sendJson(owner, 'POST', `/api/stock-counts/${sc1.id}/balance`, {}, ws);
    expect(balMatched.status).toBe(200);
    expect(balMatched.body.status).toBe('balanced');
    expect(balMatched.body.inDoc).toBeNull();
    expect(balMatched.body.outDoc).toBeNull();
    // p2 was null so its stock remains 5
    expect((await sendJson(owner, 'GET', `/api/products/${p2.id}`, undefined, ws)).body.stockQty).toBe(5);

    // Create another sheet & test cancel (member 403, owner 200)
    const sc2 = (await sendJson(member, 'POST', '/api/stock-counts', { scope: 'all', note: 'Huỷ thử' }, ws)).body;
    expect((await sendJson(member, 'POST', `/api/stock-counts/${sc2.id}/cancel`, {}, ws)).status).toBe(403);

    const cancelled = await sendJson(owner, 'POST', `/api/stock-counts/${sc2.id}/cancel`, {}, ws);
    expect(cancelled.status).toBe(200);
    expect(cancelled.body.status).toBe('cancelled');

    // List with status filter
    const listCancelled = await sendJson(owner, 'GET', '/api/stock-counts?status=cancelled', undefined, ws);
    expect(listCancelled.status).toBe(200);
    expect(listCancelled.body.items).toHaveLength(1);

    // Cross-workspace 404
    const other = uniqueName('other');
    const ws2 = (await sendJson(other, 'POST', '/api/workspaces', { name: 'Shop 2' })).body.id;
    expect((await sendJson(other, 'GET', `/api/stock-counts/${sc1.id}`, undefined, ws2)).status).toBe(404);
  });
});
