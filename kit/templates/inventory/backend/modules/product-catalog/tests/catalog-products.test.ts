import { describe, expect, it } from 'vitest';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { createShopScenario, sendJson, uniqueName } from '../../../core/tests/support/workspace-helpers';

describe('catalog & products', () => {
  it('R5: rejects unauthenticated requests with 401', async () => {
    expect((await callApiAnonymous('/api/categories')).status).toBe(401);
    expect((await callApiAnonymous('/api/suppliers')).status).toBe(401);
    expect((await callApiAnonymous('/api/products')).status).toBe(401);
  });

  it('R1 R2: owner manages categories, suppliers, products (auto SKU, duplicate 409); member cannot mutate or see costPrice', async () => {
    const { ws, owner, member, outsider } = await createShopScenario();

    const catRes = await sendJson(owner, 'POST', '/api/categories', { name: 'Đồ uống' }, ws);
    expect(catRes.status).toBe(201);
    const catId = catRes.body.id;

    const catDup = await sendJson(owner, 'POST', '/api/categories', { name: 'đồ uống' }, ws);
    expect(catDup.status).toBe(409);

    const supRes = await sendJson(
      owner,
      'POST',
      '/api/suppliers',
      { name: 'Minh Phát', phone: '0901234567' },
      ws,
    );
    expect(supRes.status).toBe(201);

    const p1 = await sendJson(
      owner,
      'POST',
      '/api/products',
      {
        name: 'Cà phê sữa',
        unit: 'lon',
        categoryId: catId,
        salePrice: 18000,
        costPrice: 12000,
        lowStockThreshold: 5,
      },
      ws,
    );
    expect(p1.status).toBe(201);
    expect(p1.body.sku).toBe('SP-000001');
    expect(p1.body.costPrice).toBe(12000);

    const pDupSku = await sendJson(
      owner,
      'POST',
      '/api/products',
      { name: 'Trà đá', sku: 'sp-000001', unit: 'ly', salePrice: 5000 },
      ws,
    );
    expect(pDupSku.status).toBe(409);
    expect(pDupSku.body.error).toBe('Mã SKU đã có ở sản phẩm khác.');

    // Member cannot create product or delete category
    const mCreate = await sendJson(
      member,
      'POST',
      '/api/products',
      { name: 'Nước suối', unit: 'chai', salePrice: 6000 },
      ws,
    );
    expect(mCreate.status).toBe(403);

    // Member list does not expose costPrice
    const mList = await sendJson(member, 'GET', '/api/products', undefined, ws);
    expect(mList.status).toBe(200);
    expect(mList.body.items[0].costPrice).toBeUndefined();

    // Cannot delete category that has products
    const delCat = await sendJson(owner, 'DELETE', `/api/categories/${catId}`, undefined, ws);
    expect(delCat.status).toBe(409);
    expect(delCat.body.error).toBe('Danh mục đang có sản phẩm, hãy chuyển sản phẩm sang danh mục khác trước.');

    // Outsider gets 403 no-workspace
    const outRes = await sendJson(outsider, 'GET', '/api/products', undefined, ws);
    expect(outRes.status).toBe(403);
  });

  it('R2: supports GET/PATCH/DELETE on categories & suppliers (including 409 when in use & member 403)', async () => {
    const { ws, owner, member } = await createShopScenario();

    const c1 = (await sendJson(owner, 'POST', '/api/categories', { name: 'Bánh kẹo' }, ws)).body;
    const c2 = (await sendJson(owner, 'POST', '/api/categories', { name: 'Gia vị' }, ws)).body;

    const listCat = await sendJson(member, 'GET', '/api/categories', undefined, ws);
    expect(listCat.status).toBe(200);
    expect(listCat.body.items).toHaveLength(2);

    // Member cannot PATCH or DELETE category
    expect((await sendJson(member, 'PATCH', `/api/categories/${c1.id}`, { name: 'X' }, ws)).status).toBe(403);
    expect((await sendJson(member, 'DELETE', `/api/categories/${c1.id}`, undefined, ws)).status).toBe(403);

    // Owner updates & deletes empty category
    const updCat = await sendJson(owner, 'PATCH', `/api/categories/${c1.id}`, { name: 'Bánh ngọt' }, ws);
    expect(updCat.status).toBe(200);
    expect(updCat.body.name).toBe('Bánh ngọt');

    const delEmpty = await sendJson(owner, 'DELETE', `/api/categories/${c2.id}`, undefined, ws);
    expect(delEmpty.status).toBe(200);

    // Suppliers CRUD
    const s1 = (await sendJson(owner, 'POST', '/api/suppliers', { name: 'NCC A', phone: '0901112223' }, ws)).body;
    const s2 = (await sendJson(owner, 'POST', '/api/suppliers', { name: 'NCC B' }, ws)).body;

    const listSup = await sendJson(member, 'GET', '/api/suppliers', undefined, ws);
    expect(listSup.status).toBe(200);
    expect(listSup.body.items).toHaveLength(2);

    expect((await sendJson(member, 'PATCH', `/api/suppliers/${s1.id}`, { name: 'X' }, ws)).status).toBe(403);
    expect((await sendJson(member, 'DELETE', `/api/suppliers/${s1.id}`, undefined, ws)).status).toBe(403);

    const updSup = await sendJson(owner, 'PATCH', `/api/suppliers/${s1.id}`, { phone: '0909888777', note: 'Uy tín' }, ws);
    expect(updSup.status).toBe(200);
    expect(updSup.body.phone).toBe('0909888777');

    // Delete unused supplier -> 200
    expect((await sendJson(owner, 'DELETE', `/api/suppliers/${s2.id}`, undefined, ws)).status).toBe(200);

    // Create product & stock-in using s1 -> deleting s1 gives 409
    const p = (
      await sendJson(owner, 'POST', '/api/products', { name: 'Bánh quy', unit: 'hộp', salePrice: 25000 }, ws)
    ).body;
    await sendJson(
      owner,
      'POST',
      '/api/stock-docs',
      { type: 'in', reason: 'purchase', supplierId: s1.id, lines: [{ productId: p.id, qty: 5 }] },
      ws,
    );
    const delUsedSup = await sendJson(owner, 'DELETE', `/api/suppliers/${s1.id}`, undefined, ws);
    expect(delUsedSup.status).toBe(409);
    expect(delUsedSup.body.error).toBe('Nhà cung cấp đã có phiếu nhập, không xoá được.');
  });

  it('R1 R4: supports GET/PATCH /api/products/:id with costPrice RBAC, active toggle, and cross-workspace isolation', async () => {
    const { ws, owner, member } = await createShopScenario();

    const p1 = (
      await sendJson(
        owner,
        'POST',
        '/api/products',
        { name: 'Trà xanh', sku: 'TX-01', unit: 'chai', salePrice: 12000, costPrice: 7000 },
        ws,
      )
    ).body;
    const p2 = (
      await sendJson(
        owner,
        'POST',
        '/api/products',
        { name: 'Trà đào', sku: 'TD-01', unit: 'chai', salePrice: 15000, costPrice: 9000 },
        ws,
      )
    ).body;

    // GET /api/products/:id as owner vs member
    const gOwner = await sendJson(owner, 'GET', `/api/products/${p1.id}`, undefined, ws);
    expect(gOwner.status).toBe(200);
    expect(gOwner.body.costPrice).toBe(7000);

    const gMember = await sendJson(member, 'GET', `/api/products/${p1.id}`, undefined, ws);
    expect(gMember.status).toBe(200);
    expect(gMember.body.costPrice).toBeUndefined();

    // Member cannot PATCH product
    expect((await sendJson(member, 'PATCH', `/api/products/${p1.id}`, { salePrice: 13000 }, ws)).status).toBe(403);

    // Owner updates price, SKU, active=false
    const patchOk = await sendJson(
      owner,
      'PATCH',
      `/api/products/${p1.id}`,
      { salePrice: 14000, sku: 'TX-NEW', active: false },
      ws,
    );
    expect(patchOk.status).toBe(200);
    expect(patchOk.body.salePrice).toBe(14000);
    expect(patchOk.body.sku).toBe('TX-NEW');
    expect(patchOk.body.active).toBe(false);

    // Duplicate SKU on update -> 409
    const patchDup = await sendJson(owner, 'PATCH', `/api/products/${p2.id}`, { sku: 'tx-new' }, ws);
    expect(patchDup.status).toBe(409);

    // Cross-workspace 404
    const other = uniqueName('other');
    const ws2 = (await sendJson(other, 'POST', '/api/workspaces', { name: 'Shop 2' })).body.id;
    expect((await sendJson(other, 'GET', `/api/products/${p1.id}`, undefined, ws2)).status).toBe(404);
  });
});
