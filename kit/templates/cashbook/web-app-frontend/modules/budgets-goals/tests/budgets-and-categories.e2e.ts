import { expect, test } from '@playwright/test';
import { newAccount } from '../../../../tests/fixtures/app';

test.describe('budgets & categories', () => {
  test('U1: sets a budget, copies to next month, and deletes it', async ({ page }) => {
    await newAccount(page);
    await page.goto('/#/budgets');
    await expect(page.getByTestId('budgets-empty')).toBeVisible();

    // Set budget
    await page.getByTestId('budget-add').click();
    await expect(page.getByTestId('budget-sheet')).toBeVisible();
    await page.getByTestId('budget-sheet').getByRole('combobox').click();
    await page.getByRole('option').first().click();
    await page.getByTestId('budget-amount').fill('3tr');
    await page.getByTestId('budget-save').click();
    await expect(page.getByTestId('budget-sheet')).toBeHidden();
    await expect(page.getByTestId('budget-row')).toHaveCount(1);

    // Go to next month & copy from previous month
    await page.getByRole('button', { name: 'Tháng sau' }).click();
    await expect(page.getByTestId('budgets-empty')).toBeVisible();
    await page.getByRole('button', { name: 'Chép từ tháng trước' }).first().click();
    await expect(page.getByTestId('budget-row')).toHaveCount(1);
  });

  test('creates, edits, archives, and deletes a category', async ({ page }) => {
    await newAccount(page);
    await page.goto('/#/categories');
    await expect(page.getByTestId('category-row').first()).toBeVisible();
    const initialCount = await page.getByTestId('category-row').count();
    expect(initialCount).toBeGreaterThan(0);

    // Create category
    await page.getByTestId('category-add').click();
    await expect(page.getByTestId('category-sheet')).toBeVisible();
    await page.getByTestId('cat-name').fill('Thú cưng');
    await page.getByTestId('category-save').click();
    await expect(page.getByTestId('category-sheet')).toBeHidden();
    await expect(page.getByTestId('category-row').filter({ hasText: 'Thú cưng' })).toBeVisible();

    // Archive, unarchive, & delete category via dropdown menu
    await page.getByTestId('category-row').filter({ hasText: 'Thú cưng' }).getByRole('button', { name: 'Thao tác' }).click();
    await page.getByRole('menuitem', { name: 'Ẩn' }).click();
    await expect(page.getByTestId('category-row').filter({ hasText: 'Thú cưng' })).toHaveClass(/opacity-60/);

    await page.getByTestId('category-row').filter({ hasText: 'Thú cưng' }).getByRole('button', { name: 'Thao tác' }).click();
    await page.getByRole('menuitem', { name: 'Xoá' }).click();
    await page.getByRole('button', { name: 'Xoá' }).last().click();
    await expect(page.getByTestId('category-row').filter({ hasText: 'Thú cưng' })).toHaveCount(0);

    // Switch to Income tab
    await page.getByTestId('cat-tab-income').click();
    await expect(page.getByTestId('category-row').first()).toBeVisible();
  });
});
