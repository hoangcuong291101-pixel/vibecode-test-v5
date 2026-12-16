import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('stock docs & stock-out flow', () => {
  test('creates stock-out doc, lists on StockDocsScreen, and cancels doc', async ({ page }) => {
    await newAccount(page);
    const ws = await newWorkspace(page, 'Tạp hoá Phiếu Kho');

    const p = await (
      await page.request.post('/api/products', {
        headers: { 'X-Workspace-Id': String(ws.id) },
        data: { name: 'Bánh quy', unit: 'hộp', salePrice: 40000, costPrice: 25000 },
      })
    ).json();
    await page.request.post('/api/stock-docs', {
      headers: { 'X-Workspace-Id': String(ws.id) },
      data: { type: 'in', reason: 'purchase', lines: [{ productId: p.id, qty: 10, unitCost: 25000 }] },
    });

    // Navigate to create stock-out doc (#/stock/new?type=out)
    await page.goto('/#/stock/new?type=out');
    await page.getByTestId('stock-doc-product-search').fill('Bánh quy');
    await page.getByRole('button', { name: /Bánh quy/ }).click();

    await page.getByTestId('stock-doc-submit').click();
    await expect(page.getByText('Đã lưu phiếu PX-000001.')).toBeVisible();

    // Lands on /stock/docs?tab=out with PX-000001 detail sheet open
    await expect(page.getByText('PX-000001', { exact: true })).toBeVisible();

    // Cancel doc from detail sheet
    await page.getByRole('button', { name: 'Huỷ phiếu' }).click();
    await page.getByRole('button', { name: 'Huỷ phiếu' }).last().click();
    await expect(page.getByText('Đã huỷ phiếu.')).toBeVisible();
  });
});
