import { describe, expect, it } from 'vitest';
import { createShopScenario, sendJson, uniqueName } from '../support/workspace-helpers';

describe('wiring: product-catalog -> stock -> sales-pos -> reports', () => {
  it('connects product creation, stock receipt, POS sale, stock ledger, and reports', async () => {
    const { ws, owner } = await createShopScenario();

    // 1. product-catalog: tạo danh mục + sản phẩm
    const cat = await sendJson(owner, 'POST', '/api/categories', { name: uniqueName('Đồ uống') }, ws);
    expect(cat.status).toBe(201);
    const prod = await sendJson(
      owner,
      'POST',
      '/api/products',
      {
        name: uniqueName('Cà phê sữa'),
        unit: 'ly',
        categoryId: cat.body.id,
        salePrice: 35000,
        costPrice: 15000,
        lowStockThreshold: 5,
      },
      ws,
    );
    expect(prod.status).toBe(201);
    const productId = prod.body.id as number;

    // 2. stock: nhập kho 10 ly
    const stockIn = await sendJson(
      owner,
      'POST',
      '/api/stock-docs',
      {
        type: 'in',
        reason: 'purchase',
        lines: [{ productId, qty: 10, unitCost: 15000 }],
      },
      ws,
    );
    expect(stockIn.status).toBe(201);

    // 3. sales-pos: bán 3 ly tại quầy, giảm giá 5000
    const order = await sendJson(
      owner,
      'POST',
      '/api/orders',
      {
        lines: [{ productId, qty: 3 }],
        discount: 5000,
        paymentMethod: 'cash',
      },
      ws,
    );
    expect(order.status).toBe(201);
    expect(order.body.total).toBe(100000);

    // Kiểm tra tồn kho giảm còn 7 và sổ kho có 2 dòng (in +10, sale -3)
    const prodAfter = await sendJson(owner, 'GET', `/api/products?q=${encodeURIComponent(prod.body.sku as string)}`, undefined, ws);
    expect(prodAfter.status).toBe(200);
    expect((prodAfter.body.items[0] as unknown as { stockQty: number }).stockQty).toBe(7);

    const movements = await sendJson(owner, 'GET', `/api/stock/movements?productId=${productId}`, undefined, ws);
    expect(movements.status).toBe(200);
    expect((movements.body.items as unknown[]).length).toBe(2);

    // 4. reports: dashboard ghi nhận doanh thu 100.000 và lãi gộp 55.000
    const dash = await sendJson(owner, 'GET', '/api/dashboard', undefined, ws);
    expect(dash.status).toBe(200);
    expect((dash.body.kpi as { revenue: number; grossProfit: number }).revenue).toBe(100000);
    expect((dash.body.kpi as { revenue: number; grossProfit: number }).grossProfit).toBe(55000);
  });
});
