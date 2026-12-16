import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('products screen', () => {
  test('creates product with auto SKU, validates duplicate SKU, and toggles active', async ({ page }) => {
    await newAccount(page);
    await newWorkspace(page, 'Tạp hoá An');

    await page.goto('/#/products');
    await expect(page.getByTestId('products-empty')).toBeVisible();

    await page.getByTestId('products-add').click();
    await page.getByTestId('product-name').fill('Cà phê hạt 500g');
    await page.getByTestId('product-unit').fill('gói');
    await page.getByTestId('product-sale-price').fill('150000');
    await page.getByTestId('product-cost-price').fill('95000');
    await page.getByTestId('product-submit').click();

    await expect(page.getByText('Đã thêm sản phẩm.')).toBeVisible();
    await expect(page.getByText('SP-000001')).toBeVisible();
    await expect(page.getByText('150.000 ₫')).toBeVisible();
    await expect(page.getByTestId('product-name')).toHaveCount(0);

    // Duplicate SKU error
    await page.getByTestId('products-add').click();
    await page.getByTestId('product-name').fill('Trà túi lọc');
    await page.getByTestId('product-sku').fill('SP-000001');
    await page.getByTestId('product-unit').fill('hộp');
    await page.getByTestId('product-sale-price').fill('45000');
    await page.getByTestId('product-submit').click();
    await expect(page.getByTestId('product-sku-error')).toHaveText('Mã SKU đã có ở sản phẩm khác.');
    await page.locator('form').getByRole('button', { name: 'Đóng' }).click();

    // Edit product price
    await page.getByTestId('product-row').first().getByRole('button').last().click();
    await page.getByRole('menuitem', { name: 'Sửa' }).click();
    await page.getByTestId('product-sale-price').fill('165000');
    await page.getByTestId('product-submit').click();
    await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible();
    await expect(page.getByText('165.000 ₫')).toBeVisible();

    // Toggle active -> Ngừng bán & filter by Ngừng bán
    await page.getByTestId('product-row').first().getByRole('button').last().click();
    await page.getByRole('menuitem', { name: 'Ngừng bán' }).click();
    await page.getByRole('button', { name: 'Ngừng bán', exact: true }).click();
    await expect(page.getByText('Đã ngừng bán sản phẩm.')).toBeVisible();

    await page.getByRole('button', { name: 'Ngừng bán', exact: true }).click();
    await expect(page.getByTestId('product-row')).toHaveCount(1);
    await page.getByRole('button', { name: 'Đang bán', exact: true }).click();
    await expect(page.getByTestId('products-empty')).toBeVisible();
  });
});
