import { describe, expect, it } from 'vitest';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { createShopScenario, sendJson } from '../../../core/tests/support/workspace-helpers';

describe('report-dashboard', () => {
  it('R3: unauthenticated requests return 401', async () => {
    expect((await callApiAnonymous('/api/dashboard')).status).toBe(401);
    expect((await callApiAnonymous('/api/reports/sales')).status).toBe(401);
    expect((await callApiAnonymous('/api/reports/top-products')).status).toBe(401);
  });

  it('R1: returns dashboard & reports with role checks, excludes cancelled orders, and matches totals', async () => {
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
    await sendJson(
      owner,
      'POST',
      '/api/stock-docs',
      { type: 'in', reason: 'purchase', lines: [{ productId: p1.id, qty: 10, unitCost: 60000 }] },
      ws,
    );

    const o1 = (
      await sendJson(
        owner,
        'POST',
        '/api/orders',
        { lines: [{ productId: p1.id, qty: 2 }], discount: 10000, paymentMethod: 'cash' },
        ws,
      )
    ).body;
    const o2 = (
      await sendJson(
        owner,
        'POST',
        '/api/orders',
        { lines: [{ productId: p1.id, qty: 1 }], paymentMethod: 'transfer' },
        ws,
      )
    ).body;
    // Cancel o2 -> excluded from totals
    await sendJson(owner, 'POST', `/api/orders/${o2.id}/cancel`, { reason: 'Huỷ test' }, ws);

    const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);

    // Dashboard for owner
    const dashOwner = await sendJson(owner, 'GET', `/api/dashboard?from=${today}&to=${today}`, undefined, ws);
    expect(dashOwner.status).toBe(200);
    expect((dashOwner.body.kpi as { revenue: number }).revenue).toBe(190000);
    expect((dashOwner.body.kpi as { grossProfit: number }).grossProfit).toBe(70000);

    // Dashboard for member (no grossProfit)
    const dashMember = await sendJson(member, 'GET', `/api/dashboard?from=${today}&to=${today}`, undefined, ws);
    expect(dashMember.status).toBe(200);
    expect((dashMember.body.kpi as { grossProfit?: number }).grossProfit).toBeUndefined();

    // Reports: member gets 403
    const repMember = await sendJson(member, 'GET', `/api/reports/sales?from=${today}&to=${today}`, undefined, ws);
    expect(repMember.status).toBe(403);

    // Reports: owner sees sales & top-products summing to 190000
    const repSales = await sendJson(owner, 'GET', `/api/reports/sales?from=${today}&to=${today}`, undefined, ws);
    expect(repSales.status).toBe(200);
    expect((repSales.body.kpi as { revenue: number }).revenue).toBe(190000);
    expect(o1.id).toBeGreaterThan(0);

    const repTop = await sendJson(
      owner,
      'GET',
      `/api/reports/top-products?from=${today}&to=${today}&by=revenue&limit=10`,
      undefined,
      ws,
    );
    expect(repTop.status).toBe(200);
    expect(repTop.body.items[0].revenue).toBe(190000);
  });

  it('R1 R2: supports prevFrom/prevTo comparison, bucket=month (>62 days), by=qty, and multi-line line_discount', async () => {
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
        { name: 'Trà đá', unit: 'ly', salePrice: 10000, costPrice: 2000 },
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
          { productId: p1.id, qty: 10, unitCost: 60000 },
          { productId: p2.id, qty: 20, unitCost: 2000 },
        ],
      },
      ws,
    );

    // Order with 10% discount across 2 lines: p1 (1*100k -> 90k), p2 (5*10k=50k -> 45k)
    await sendJson(
      owner,
      'POST',
      '/api/orders',
      {
        lines: [
          { productId: p1.id, qty: 1 },
          { productId: p2.id, qty: 5 },
        ],
        discount: 15000,
        paymentMethod: 'cash',
      },
      ws,
    );

    // >62 days range -> bucket=month
    const today = new Date(Date.now() + 7 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const longSales = await sendJson(
      owner,
      'GET',
      `/api/reports/sales?from=2025-01-01&to=${today}`,
      undefined,
      ws,
    );
    expect(longSales.status).toBe(200);
    const period = longSales.body.period as { bucket: string; prevFrom: string; prevTo: string };
    expect(period.bucket).toBe('month');
    expect(period.prevFrom).toBeTruthy();
    expect(period.prevTo).toBeTruthy();
    expect((longSales.body.previous as { revenue: number }).revenue).toBe(0);
    expect((longSales.body.kpi as { revenue: number }).revenue).toBe(135000);

    // by=qty puts p2 (qty 5) before p1 (qty 1), with allocated line_discount
    const topByQty = await sendJson(
      owner,
      'GET',
      `/api/reports/top-products?from=${today}&to=${today}&by=qty&limit=10`,
      undefined,
      ws,
    );
    expect(topByQty.status).toBe(200);
    expect(topByQty.body.items[0].productId).toBe(p2.id);
    expect(topByQty.body.items[0].qtySold).toBe(5);
    expect(topByQty.body.items[0].revenue).toBe(45000);
    expect(topByQty.body.items[1].productId).toBe(p1.id);
    expect(topByQty.body.items[1].revenue).toBe(90000);

    // Member gets 403 on top-products too
    expect((await sendJson(member, 'GET', '/api/reports/top-products', undefined, ws)).status).toBe(403);
  });
});
