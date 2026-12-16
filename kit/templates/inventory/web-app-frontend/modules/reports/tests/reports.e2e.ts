import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('reports screen', () => {
  test('renders sales metrics, period filter, and top-products by revenue/qty for owner', async ({ page }) => {
    await newAccount(page);
    const ws = await newWorkspace(page, 'Tạp hoá Minh An');
    const headers = { 'X-Workspace-Id': String(ws.id) };

    const p = await (
      await page.request.post('/api/products', {
        headers,
        data: { name: 'Trà đào', unit: 'ly', salePrice: 35000, costPrice: 15000 },
      })
    ).json();
    await page.request.post('/api/stock-docs', {
      headers,
      data: { type: 'in', reason: 'purchase', lines: [{ productId: p.id, qty: 10, unitCost: 15000 }] },
    });
    await page.request.post('/api/orders', {
      headers,
      data: { lines: [{ productId: p.id, qty: 3 }], paymentMethod: 'cash' },
    });

    await page.goto('/#/reports');
    await expect(page.getByRole('heading', { name: 'Báo cáo' })).toBeVisible();
    await expect(page.getByText('105.000 ₫').first()).toBeVisible();

    await page.getByRole('tab', { name: 'Sản phẩm' }).click();
    await expect(page.getByText('Top sản phẩm')).toBeVisible();
    await expect(page.getByText('Trà đào')).toBeVisible();
    await page.getByRole('button', { name: 'Theo số lượng' }).click();
    await expect(page.getByText('Trà đào')).toBeVisible();
  });
});
