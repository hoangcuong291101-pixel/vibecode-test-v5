import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('stock screens', () => {
  test('creates a stock-in receipt and updates stock balance', async ({ page }) => {
    await newAccount(page);
    const ws = await newWorkspace(page, 'Kho Minh An');
    await page.request.post('/api/products', {
      headers: { 'X-Workspace-Id': String(ws.id) },
      data: { name: 'Bánh quy bơ', unit: 'hộp', salePrice: 55000, costPrice: 35000 },
    });

    await page.goto('/#/stock/new?type=in');
    await page.getByTestId('stock-doc-product-search').fill('Bánh quy');
    await page.getByText('Bánh quy bơ').first().click();
    await page.getByTestId('stock-doc-submit').click();

    await expect(page.getByText(/Đã lưu phiếu PN-000001/)).toBeVisible();
    await page.goto('/#/stock');
    await expect(page.getByText('Bánh quy bơ')).toBeVisible();

    // Filter chips & CSV export button
    await expect(page.getByTestId('stock-export-csv')).toBeVisible();
    await page.getByRole('button', { name: 'Hết hàng' }).click();
    await expect(page.getByText('Không có mặt hàng nào')).toBeVisible();
    await page.getByRole('button', { name: 'Tất cả' }).click();
    await expect(page.getByText('Bánh quy bơ')).toBeVisible();

    // Ledger tab shows PN-000001 movement
    await page.getByRole('tab', { name: 'Sổ kho' }).click();
    await expect(page.getByText('PN-000001')).toBeVisible();
  });
});
