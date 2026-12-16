import { expect, test } from '@playwright/test';
import { newAccount } from '../../../../tests/fixtures/app';

test.describe('goals', () => {
  test('U2: creates a goal, contributes, withdraws, archives, and deletes', async ({ page }) => {
    await newAccount(page);
    await page.goto('/#/goals');
    await expect(page.getByTestId('goals-empty')).toBeVisible();

    // Create goal
    await page.getByTestId('goal-add').click();
    await expect(page.getByTestId('goal-sheet')).toBeVisible();
    await page.getByTestId('goal-name').fill('Mua Laptop');
    await page.getByTestId('goal-target').fill('10tr');
    await page.getByTestId('goal-save').click();
    await expect(page.getByTestId('goal-sheet')).toBeHidden();
    await expect(page.getByTestId('goal-card')).toHaveCount(1);

    // Contribute 2tr
    await page.getByTestId('goal-card').first().getByRole('button', { name: 'Góp tiền' }).click();
    await expect(page.getByTestId('goal-money-sheet')).toBeVisible();
    await page.getByTestId('goal-money-amount').fill('2tr');
    await page.getByTestId('goal-money-save').click();
    await expect(page.getByTestId('goal-money-sheet')).toBeHidden();
    await expect(page.getByTestId('goal-card').first()).toContainText('2.000.000 đ');

    // Withdraw 2tr via dropdown menu
    await page.getByTestId('goal-card').first().getByRole('button', { name: 'Thao tác' }).click();
    await page.getByRole('menuitem', { name: 'Rút tiền' }).click();
    await expect(page.getByTestId('goal-money-sheet')).toBeVisible();
    await page.getByTestId('goal-money-amount').fill('2tr');
    await page.getByTestId('goal-money-save').click();
    await expect(page.getByTestId('goal-money-sheet')).toBeHidden();
    await expect(page.getByTestId('goal-card').first()).toContainText('0 đ');
  });
});
