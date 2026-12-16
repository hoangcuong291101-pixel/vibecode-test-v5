import { expect, test } from '@playwright/test';
import { newAccount } from '../../../../tests/fixtures/app';

test.describe('debts', () => {
  test('U1: creates a debt, records a payment, and deletes the debt', async ({ page }) => {
    await newAccount(page);
    await page.goto('/#/debts');
    await expect(page.getByTestId('debts-empty')).toBeVisible();

    // Create lend debt
    await page.getByTestId('debt-add').click();
    await expect(page.getByTestId('debt-sheet')).toBeVisible();
    await page.getByTestId('debt-counterparty').fill('Anh Minh');
    await page.getByTestId('debt-principal').fill('1tr');
    await page.getByTestId('debt-save').click();
    await expect(page.getByTestId('debt-sheet')).toBeHidden();
    await expect(page.getByTestId('debt-row')).toHaveCount(1);

    // Open detail & record partial payment
    await page.getByTestId('debt-row').first().click();
    await expect(page.getByTestId('debt-detail-sheet')).toBeVisible();
    await page.getByTestId('debt-pay-amount').fill('400k');
    await page.getByTestId('debt-pay-save').click();
    await expect(page.getByTestId('debt-detail-sheet')).toContainText('600.000 đ');

    // Delete debt
    await page.getByTestId('debt-detail-sheet').getByRole('button', { name: 'Xoá khoản nợ' }).click();
    await page.getByRole('button', { name: 'Xoá' }).last().click();
    await expect(page.getByTestId('debts-empty')).toBeVisible();
  });
});
