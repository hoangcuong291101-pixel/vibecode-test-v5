import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('pos screen', () => {
  test('adds product to cart, checks out, and opens print preview', async ({ page }) => {
    await newAccount(page);
    const ws = await newWorkspace(page, 'Tạp hoá Minh An');
    const p = await (
      await page.request.post('/api/products', {
        headers: { 'X-Workspace-Id': String(ws.id) },
        data: { name: 'Cà phê hạt 500g', unit: 'gói', salePrice: 150000, costPrice: 95000 },
      })
    ).json();
    await page.request.post('/api/stock-docs', {
      headers: { 'X-Workspace-Id': String(ws.id) },
      data: { type: 'in', reason: 'purchase', lines: [{ productId: p.id, qty: 10, unitCost: 95000 }] },
    });

    await page.goto('/#/sales/new');
    await page.getByTestId('pos-product-card').first().click();
    await expect(page.getByTestId('pos-cart-total')).toContainText('150.000 ₫');

    await page.getByTestId('pos-checkout-submit').click();
    await expect(page.getByRole('heading', { name: 'Đã tạo đơn DH-000001' })).toBeVisible();

    await page.getByTestId('pos-done-print').click();
    await expect(page.getByTestId('print-preview-dialog')).toBeVisible();
    await expect(page.getByTestId('print-preview-dialog').getByTestId('receipt-view')).toContainText('DH-000001');
  });

  test('supports % discount, cash change, transfer, CustomerPicker, and stock limit', async ({ page }) => {
    await newAccount(page);
    const ws = await newWorkspace(page, 'Tạp hoá POS');
    const headers = { 'X-Workspace-Id': String(ws.id) };

    const pInStock = await (
      await page.request.post('/api/products', {
        headers,
        data: { name: 'Trà sữa', unit: 'ly', salePrice: 40000, costPrice: 20000 },
      })
    ).json();
    await page.request.post('/api/products', {
      headers,
      data: { name: 'Bánh hết hàng', unit: 'cái', salePrice: 15000 },
    });
    await page.request.post('/api/stock-docs', {
      headers,
      data: { type: 'in', reason: 'purchase', lines: [{ productId: pInStock.id, qty: 2, unitCost: 20000 }] },
    });
    await page.request.post('/api/customers', {
      headers,
      data: { name: 'Chị Mai', phone: '0909111222' },
    });

    await page.goto('/#/sales/new');

    // Out-of-stock product card is disabled / cannot be added
    const outCard = page.getByTestId('pos-product-card').filter({ hasText: 'Bánh hết hàng' });
    await expect(outCard).toBeDisabled();

    // Add Trà sữa up to stock limit (2) -> 3rd click shows toast
    const inCard = page.getByTestId('pos-product-card').filter({ hasText: 'Trà sữa' });
    await inCard.click();
    await inCard.click();
    await inCard.click();
    await expect(page.getByText('Chỉ còn 2 ly.')).toBeVisible();
    await expect(page.getByTestId('pos-cart-total')).toContainText('80.000 ₫');

    // Toggle discount mode to % and apply 10% -> total 72.000 ₫
    await page.getByRole('button', { name: 'đ', exact: true }).click();
    await page.getByText('Giảm giá').locator('..').locator('..').locator('input').fill('10');
    await expect(page.getByTestId('pos-cart-total')).toContainText('72.000 ₫');

    // Cash given 100.000 -> change 28.000 ₫
    await page.getByText('Khách đưa').locator('..').locator('input').fill('100000');
    await expect(page.getByText('28.000 ₫')).toBeVisible();

    // Pick customer via CustomerPicker
    await page.getByRole('button', { name: /Khách lẻ/ }).click();
    await page.getByRole('button', { name: /Chị Mai/ }).click();

    // Switch to Chuyển khoản & submit
    await page.getByRole('button', { name: 'Chuyển khoản' }).click();
    await page.getByTestId('pos-checkout-submit').click();
    await expect(page.getByRole('heading', { name: 'Đã tạo đơn DH-000001' })).toBeVisible();
  });
});
