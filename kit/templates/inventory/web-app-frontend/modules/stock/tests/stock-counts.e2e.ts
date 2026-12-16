import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('stock-counts screens', () => {
  test('creates count sheet, saves count, and balances stock', async ({ page }) => {
    await newAccount(page);
    const ws = await newWorkspace(page, 'Kho Minh An');
    await page.request.post('/api/products', {
      headers: { 'X-Workspace-Id': String(ws.id) },
      data: { name: 'Sữa tươi 1L', unit: 'hộp', salePrice: 38000, costPrice: 28000 },
    });

    await page.goto('/#/stock/counts');
    await page.getByTestId('stock-counts-add').click();
    await page.getByTestId('new-count-all').click();
    await page.getByTestId('new-count-submit').click();

    await expect(page).toHaveURL(/#\/stock\/counts\/edit\?id=/);
    await expect(page.getByText('Sữa tươi 1L')).toBeVisible();
    await page.getByTestId('count-qty-input').first().fill('5');
    await page.getByTestId('count-save').click();
    await expect(page.getByText('Đã lưu số đếm.')).toBeVisible();

    await page.getByTestId('count-balance').click();
    await page.getByTestId('confirm-dialog-submit').click();
    await expect(page.getByText(/Đã cân bằng kho/)).toBeVisible();

    // Create a second count sheet & cancel it
    await page.goto('/#/stock/counts');
    await page.getByTestId('stock-counts-add').click();
    await page.getByTestId('new-count-all').click();
    await page.getByTestId('new-count-submit').click();
    await expect(page).toHaveURL(/#\/stock\/counts\/edit\?id=/);

    await page.getByRole('button', { name: 'Huỷ phiếu kiểm' }).click();
    await page.getByRole('button', { name: 'Huỷ phiếu kiểm' }).last().click();
    await expect(page.getByText('Đã huỷ phiếu kiểm.')).toBeVisible();
  });
});
