import { expect, test } from '@playwright/test';
import { newAccount } from '../../../../tests/fixtures/app';

test.describe('cashbook cross-module wiring', () => {
  test('U3: expense transaction created via quick-add updates budget progress', async ({ page }) => {
    await newAccount(page);
    await page.goto('/#/');
    await expect(page.getByTestId('overview-title')).toBeVisible();

    // Add expense transaction via quick-add button
    const headerBtn = page.getByTestId('header-add-tx');
    if (await headerBtn.isVisible()) {
      await headerBtn.click();
    } else {
      await page.getByTestId('fab-add-tx').click();
    }
    await expect(page.getByTestId('tx-sheet')).toBeVisible();
    await page.getByTestId('tx-amount').fill('300k');
    await page.getByTestId('category-grid-item').first().click();
    await page.getByTestId('tx-save').click();
    await expect(page.getByTestId('tx-sheet')).toBeHidden();

    // Open budgets and set a budget for the first expense category
    await page.goto('/#/budgets');
    await page.getByTestId('budget-add').click();
    await expect(page.getByTestId('budget-sheet')).toBeVisible();
    await page.getByTestId('budget-sheet').getByRole('combobox').click();
    await page.getByRole('option').first().click();
    await page.getByTestId('budget-amount').fill('1tr');
    await page.getByTestId('budget-save').click();
    await expect(page.getByTestId('budget-sheet')).toBeHidden();

    // Budget list shows 300.000 đ spent from the transaction
    await expect(page.getByTestId('budget-row').first()).toContainText('300.000 đ');
  });
});
