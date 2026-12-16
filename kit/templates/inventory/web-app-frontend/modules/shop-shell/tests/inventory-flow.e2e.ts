import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test('wiring: create product -> stock in -> POS sale -> stock deducted', async ({ page }) => {
  await newAccount(page);
  await newWorkspace(page, 'Tiệm Wiring');

  // 1. Tạo sản phẩm trong product-catalog
  await page.goto('/#/products');
  await page.getByTestId('products-add').click();
  await page.getByTestId('product-name').fill('Trà đào cam sả');
  await page.getByTestId('product-unit').fill('ly');
  await page.getByTestId('product-sale-price').fill('40000');
  await page.getByTestId('product-cost-price').fill('18000');
  await page.getByTestId('product-submit').click();
  await expect(page.getByText('Đã thêm sản phẩm.')).toBeVisible();

  // 2. Nhập kho 1 ly trong stock
  await page.goto('/#/stock/new?type=in');
  await page.getByTestId('stock-doc-product-search').fill('Trà đào');
  await page.getByText('Trà đào cam sả').first().click();
  await page.getByTestId('stock-doc-submit').click();
  await expect(page.getByText(/Đã lưu phiếu PN-/)).toBeVisible();

  // 3. Bán tại quầy POS trong sales-pos
  await page.goto('/#/sales/new');
  await page.getByTestId('pos-product-card').first().click();
  await page.getByTestId('pos-checkout-submit').click();
  await expect(page.getByTestId('pos-done-print')).toBeVisible();

  // 4. Kiểm tra tồn kho về 0 (Hết hàng) ở trang Tồn kho
  await page.goto('/#/stock');
  await expect(page.getByText('Trà đào cam sả').first()).toBeVisible();
  await expect(page.getByText('Hết hàng').first()).toBeVisible();
});
