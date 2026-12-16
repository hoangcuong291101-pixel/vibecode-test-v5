import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace } from '../../../../tests/fixtures/app';

test.describe('customers screen', () => {
  test('creates customer, validates duplicate phone, and searches', async ({ page }) => {
    await newAccount(page);
    await newWorkspace(page, 'Tạp hoá An');

    await page.goto('/#/customers');
    await expect(page.getByTestId('customers-empty')).toBeVisible();

    await page.getByTestId('customers-add').click();
    await page.getByTestId('customer-name').fill('Chị Hoa');
    await page.getByTestId('customer-phone').fill('0912 345 678');
    await page.getByTestId('customer-submit').click();
    await expect(page.getByText('Đã thêm khách hàng.')).toBeVisible();
    await expect(page.getByText('0912 345 678')).toBeVisible();

    await page.getByTestId('customers-add').click();
    await page.getByTestId('customer-name').fill('Cô Lan');
    await page.getByTestId('customer-phone').fill('0912345678');
    await page.getByTestId('customer-submit').click();
    await expect(page.getByTestId('customer-phone-error')).toHaveText('Số điện thoại đã có ở khách hàng Chị Hoa.');
    await page.locator('form').getByRole('button', { name: 'Đóng' }).click();
    await expect(page.getByTestId('customer-name')).toHaveCount(0);

    // Search, open detail/edit sheet, check history, edit, and delete customer
    await page.getByPlaceholder('Tìm tên hoặc số điện thoại…').fill('chi hoa');
    await expect(page.getByTestId('customer-row')).toHaveCount(1);

    await page.getByTestId('customer-row').first().click();
    await expect(page.getByText('Lịch sử mua')).toBeVisible();
    await page.getByTestId('customer-name').fill('Chị Hoa VIP');
    await page.getByTestId('customer-submit').click();
    await expect(page.getByText('Đã lưu thay đổi.')).toBeVisible();
    await expect(page.getByText('Chị Hoa VIP')).toBeVisible();

    await page.getByRole('button', { name: 'Xoá Chị Hoa VIP' }).click();
    await page.getByRole('button', { name: 'Xoá', exact: true }).click();
    await expect(page.getByText('Đã xoá khách hàng.')).toBeVisible();
  });
});
