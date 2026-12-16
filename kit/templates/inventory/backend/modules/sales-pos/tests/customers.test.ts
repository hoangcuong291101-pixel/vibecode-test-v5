import { describe, expect, it } from 'vitest';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { createShopScenario, sendJson, uniqueName } from '../../../core/tests/support/workspace-helpers';

describe('customers', () => {
  it('R6: rejects unauthenticated requests with 401', async () => {
    expect((await callApiAnonymous('/api/customers')).status).toBe(401);
  });

  it('R2 R4: CRUD, phone normalization, duplicate 409, accent search, role permissions', async () => {
    const { ws, owner, member } = await createShopScenario();

    const c1 = await sendJson(
      member,
      'POST',
      '/api/customers',
      { name: 'Chị Hoa', phone: '0912 345.678', note: 'Khách quen' },
      ws,
    );
    expect(c1.status).toBe(201);
    expect(c1.body.phone).toBe('0912345678');

    const cDup = await sendJson(
      owner,
      'POST',
      '/api/customers',
      { name: 'Cô Lan', phone: '0912345678' },
      ws,
    );
    expect(cDup.status).toBe(409);
    expect(cDup.body.error).toBe('Số điện thoại đã có ở khách hàng Chị Hoa.');

    // Empty phone allowed for multiple customers
    const c2 = await sendJson(member, 'POST', '/api/customers', { name: 'Anh Tuấn', phone: '' }, ws);
    const c3 = await sendJson(member, 'POST', '/api/customers', { name: 'Chú Bảy', phone: '' }, ws);
    expect(c2.status).toBe(201);
    expect(c3.status).toBe(201);

    // Search without accents and partial phone
    const searchName = await sendJson(member, 'GET', '/api/customers?q=chi%20hoa', undefined, ws);
    expect(searchName.body.items).toHaveLength(1);
    const searchPhone = await sendJson(member, 'GET', '/api/customers?q=345', undefined, ws);
    expect(searchPhone.body.items).toHaveLength(1);

    // Member cannot delete (403)
    const mDel = await sendJson(member, 'DELETE', `/api/customers/${c2.body.id}`, undefined, ws);
    expect(mDel.status).toBe(403);

    // Owner deletes customer without orders
    const oDel = await sendJson(owner, 'DELETE', `/api/customers/${c2.body.id}`, undefined, ws);
    expect(oDel.status).toBe(200);

    // Another workspace's customer is 404
    const otherOwner = uniqueName('other');
    const ws2 = (await sendJson(otherOwner, 'POST', '/api/workspaces', { name: 'Cửa hàng 2' })).body.id;
    const foreign = await sendJson(otherOwner, 'GET', `/api/customers/${c1.body.id}`, undefined, ws2);
    expect(foreign.status).toBe(404);
  });

  it('R4: updates customer details, rejects duplicate phone on PATCH, and returns customer order history', async () => {
    const { ws, owner, member } = await createShopScenario();

    const c1 = (await sendJson(member, 'POST', '/api/customers', { name: 'Anh An', phone: '0901234567' }, ws)).body;
    const c2 = (await sendJson(member, 'POST', '/api/customers', { name: 'Chị Bình', phone: '0909888777' }, ws)).body;

    // Member can PATCH customer
    const upd = await sendJson(
      member,
      'PATCH',
      `/api/customers/${c1.id}`,
      { name: 'Anh An VIP', phone: '0901 234 568', note: 'Thân thiết' },
      ws,
    );
    expect(upd.status).toBe(200);
    expect(upd.body.name).toBe('Anh An VIP');
    expect(upd.body.phone).toBe('0901234568');

    // Duplicate phone on PATCH -> 409
    const dupUpd = await sendJson(owner, 'PATCH', `/api/customers/${c1.id}`, { phone: '0909888777' }, ws);
    expect(dupUpd.status).toBe(409);
    expect(dupUpd.body.error).toBe('Số điện thoại đã có ở khách hàng Chị Bình.');

    // Create product & order for c2 -> GET /api/customers/:id includes orders
    const p = (
      await sendJson(owner, 'POST', '/api/products', { name: 'Bánh mì', unit: 'cái', salePrice: 20000 }, ws)
    ).body;
    await sendJson(owner, 'POST', '/api/stock-docs', { type: 'in', reason: 'purchase', lines: [{ productId: p.id, qty: 5 }] }, ws);
    await sendJson(member, 'POST', '/api/orders', { lines: [{ productId: p.id, qty: 2 }], paymentMethod: 'cash', customerId: c2.id }, ws);

    const detail = await sendJson(member, 'GET', `/api/customers/${c2.id}`, undefined, ws);
    expect(detail.status).toBe(200);
    expect(detail.body.orderCount).toBe(1);
    expect(detail.body.totalSpent).toBe(40000);

    const history = await sendJson(member, 'GET', `/api/orders?customerId=${c2.id}`, undefined, ws);
    expect(history.status).toBe(200);
    expect(history.body.items).toHaveLength(1);
  });
});
