import { expect, test } from '@playwright/test';
import { newAccount } from '../../../../tests/fixtures/app';

test.describe('recurring rules', () => {
  test('U3: creates, pauses, resumes, and deletes a recurring rule', async ({ page }) => {
    await newAccount(page);
    await page.goto('/#/transactions?tab=recurring');
    await expect(page.getByTestId('tab-recurring')).toBeVisible();

    // Create recurring rule
    await page.getByTestId('recurring-add').click();
    await expect(page.getByTestId('tx-sheet')).toBeVisible();
    await page.getByTestId('tx-amount').fill('35k');
    await page.getByTestId('category-grid-item').first().click();
    await page.getByTestId('tx-note').fill('Cà phê định kỳ');
    await page.getByTestId('tx-save').click();
    await expect(page.getByTestId('tx-sheet')).toBeHidden();

    await expect(page.getByTestId('recurring-row')).toHaveCount(1);
    await expect(page.getByTestId('recurring-row').first()).toContainText('Cà phê định kỳ');

    // Pause rule via Switch
    await page.getByTestId('recurring-row').first().getByRole('switch', { name: 'Đang chạy' }).click();
    await expect(page.getByTestId('recurring-row').first()).toContainText('Tạm dừng');

    // Resume rule
    await page.getByTestId('recurring-row').first().getByRole('switch', { name: 'Đang chạy' }).click();
    await expect(page.getByTestId('recurring-row').first()).not.toContainText('Tạm dừng');

    // Delete rule via edit sheet
    await page.getByTestId('recurring-row').first().getByRole('button').first().click();
    await expect(page.getByTestId('tx-sheet')).toBeVisible();
    await page.getByTestId('tx-delete').click();
    await page.getByRole('button', { name: 'Xoá' }).last().click();
    await expect(page.getByTestId('recurring-row')).toHaveCount(0);
  });
});
