import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('orders screen', () => {
  test('lists orders and cancels an order restoring stock', async ({ page }) => {
    await newAccount(page);
    const ws = await newWorkspace(page, 'Tạp hoá Minh An');
    const p = await (
      await page.request.post('/api/products', {
        headers: { 'X-Workspace-Id': String(ws.id) },
        data: { name: 'Nước suối', unit: 'chai', salePrice: 10000, costPrice: 5000 },
      })
    ).json();
    await page.request.post('/api/stock-docs', {
      headers: { 'X-Workspace-Id': String(ws.id) },
      data: { type: 'in', reason: 'purchase', lines: [{ productId: p.id, qty: 10, unitCost: 5000 }] },
    });
    await page.request.post('/api/orders', {
      headers: { 'X-Workspace-Id': String(ws.id) },
      data: { lines: [{ productId: p.id, qty: 2 }], paymentMethod: 'cash' },
    });

    await page.goto('/#/sales');
    await expect(page.getByText('DH-000001')).toBeVisible();
    await page.getByText('DH-000001').click();

    // Open receipt print preview and toggle A5 / K80
    await page.getByRole('button', { name: 'In phiếu' }).click();
    await expect(page.getByTestId('print-preview-dialog')).toBeVisible();
    await page.getByRole('button', { name: 'A5' }).click();
    await expect(page.getByTestId('print-preview-dialog').getByTestId('receipt-view')).toHaveClass(/a5/);
    await page.getByRole('button', { name: 'K80' }).click();
    await expect(page.getByTestId('print-preview-dialog').getByTestId('receipt-view')).toHaveClass(/k80/);
    await page.keyboard.press('Escape');

    await page.getByTestId('order-cancel-btn').click();
    await page.getByTestId('order-cancel-reason').fill('Khách đổi ý');
    await page.getByTestId('order-cancel-confirm').click();

    await expect(page.getByText('Đã huỷ đơn, hàng đã được trả về kho.')).toBeVisible();

    // Filter by status "Đã huỷ"
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Đã huỷ' }).click();
    await expect(page.getByText('DH-000001')).toBeVisible();
  });
});
