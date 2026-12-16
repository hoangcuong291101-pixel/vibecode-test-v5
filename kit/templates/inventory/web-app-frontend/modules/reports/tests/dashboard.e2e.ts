import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('dashboard screen', () => {
  test('renders KPI cards with live sales metrics, date range picker, and global search', async ({ page }) => {
    await newAccount(page);
    const ws = await newWorkspace(page, 'Tạp hoá Minh An');
    const headers = { 'X-Workspace-Id': String(ws.id) };

    const p = await (
      await page.request.post('/api/products', {
        headers,
        data: { name: 'Cà phê', unit: 'gói', salePrice: 120000, costPrice: 70000 },
      })
    ).json();
    await page.request.post('/api/stock-docs', {
      headers,
      data: { type: 'in', reason: 'purchase', lines: [{ productId: p.id, qty: 10, unitCost: 70000 }] },
    });
    await page.request.post('/api/orders', {
      headers,
      data: { lines: [{ productId: p.id, qty: 2 }], paymentMethod: 'cash' },
    });

    await page.goto('/#/');
    await expect(page.getByTestId('dashboard-title')).toBeVisible();
    await expect(page.getByTestId('dashboard-kpi')).toHaveCount(4);
    await expect(page.getByTestId('dashboard-kpi').first()).toContainText('240.000 ₫');

    await page.getByTestId('dashboard-period').click();
    await page.getByRole('button', { name: 'Tháng này' }).click();

    await expect(page.getByTestId('global-search-input')).toBeVisible();
  });
});
