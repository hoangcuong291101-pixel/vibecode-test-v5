import { expect, test } from '@playwright/test';
import { newAccount } from '../../../../tests/fixtures/app';

test.describe('wallets screen', () => {
  test('U1: creates, edits, archives, and deletes a wallet', async ({ page }) => {
    await newAccount(page);
    await page.goto('/#/wallets');
    await expect(page.getByTestId('wallet-row')).toHaveCount(1);

    // Create wallet
    await page.getByTestId('wallet-add').click();
    await expect(page.getByTestId('wallet-sheet')).toBeVisible();
    await page.getByTestId('wallet-name').fill('Vietcombank');
    await page.getByTestId('wallet-opening').fill('5tr');
    await page.locator('[data-test$="-w3"]').click();
    await page.getByTestId('wallet-save').click();

    await expect(page.getByTestId('wallet-sheet')).toBeHidden();
    await expect(page.getByTestId('wallet-row')).toHaveCount(2);
    await expect(page.getByTestId('wallet-row').filter({ hasText: 'Vietcombank' })).toContainText('5.000.000 đ');

    // Edit wallet via dropdown menu
    await page.getByTestId('wallet-row').filter({ hasText: 'Vietcombank' }).getByRole('button', { name: 'Thao tác' }).click();
    await page.getByRole('menuitem', { name: 'Sửa' }).click();
    await page.getByTestId('wallet-name').fill('VCB Chính');
    await page.getByTestId('wallet-save').click();
    await expect(page.getByTestId('wallet-row').filter({ hasText: 'VCB Chính' })).toBeVisible();

    // Archive wallet, expand archived list, and unarchive
    await page.getByTestId('wallet-row').filter({ hasText: 'VCB Chính' }).getByRole('button', { name: 'Thao tác' }).click();
    await page.getByRole('menuitem', { name: 'Ẩn ví' }).click();
    await expect(page.getByRole('button', { name: /Hiện ví đã ẩn/ })).toBeVisible();
    await page.getByRole('button', { name: /Hiện ví đã ẩn/ }).click();
    await page.getByRole('button', { name: 'Hiện lại' }).click();
    await expect(page.getByTestId('wallet-row').filter({ hasText: 'VCB Chính' })).toBeVisible();

    // Delete wallet
    await page.getByTestId('wallet-row').filter({ hasText: 'VCB Chính' }).getByRole('button', { name: 'Thao tác' }).click();
    await page.getByRole('menuitem', { name: 'Xoá' }).click();
    await page.getByRole('button', { name: 'Xoá' }).last().click();
    await expect(page.getByTestId('wallet-row')).toHaveCount(1);
  });
});
