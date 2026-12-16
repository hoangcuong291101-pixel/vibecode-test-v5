import { expect, test } from '@playwright/test';
import { newAccount, watchWrites } from '../../../../tests/fixtures/app';

test.describe('transactions screen & quick add', () => {
  test('U2: validates quick-add, saves & adds more, filters with URL sync, clears, edits, exports CSV, and deletes', async ({ page }) => {
    await newAccount(page);
    await page.goto('/#/');
    await expect(page.getByTestId('overview-empty')).toBeVisible();

    // Open quick add
    const headerBtn = page.getByTestId('header-add-tx');
    if (await headerBtn.isVisible()) {
      await headerBtn.click();
    } else {
      await page.getByTestId('fab-add-tx').click();
    }
    await expect(page.getByTestId('tx-sheet')).toBeVisible();

    // Client validation blocks request
    const writes = watchWrites(page);
    await page.getByTestId('tx-save').click();
    await expect(page.getByTestId('tx-amount-error')).toHaveText('Vui lòng nhập số tiền.');
    expect(writes).toHaveLength(0);

    // Save and add more
    await page.getByTestId('tx-amount').fill('45k');
    await page.getByTestId('category-grid-item').first().click();
    await page.getByTestId('tx-note').fill('Phở bò sáng');
    await page.getByTestId('tx-save-more').click();
    await expect(page.getByTestId('tx-sheet')).toBeVisible();

    // Second tx (income)
    await page.getByTestId('tx-tab-income').click();
    await page.getByTestId('tx-amount').fill('2tr');
    await page.getByTestId('category-grid-item').first().click();
    await page.getByTestId('tx-note').fill('Thưởng dự án');
    await page.getByTestId('tx-save').click();
    await expect(page.getByTestId('tx-sheet')).toBeHidden();

    // Navigate to transactions & verify both rows
    await page.goto('/#/transactions');
    await expect(page.getByTestId('tx-row')).toHaveCount(2);

    // Filter by type=income & search -> URL syncs
    await page.getByTestId('tx-type-income').click();
    await expect(page).toHaveURL(/type=income/);
    await expect(page.getByTestId('tx-row')).toHaveCount(1);
    await expect(page.getByTestId('tx-row').first()).toContainText('Thưởng dự án');

    // Search
    await page.getByTestId('tx-type-all').click();
    await page.getByTestId('tx-search').fill('pho');
    await expect(page.getByTestId('tx-row')).toHaveCount(1);
    await expect(page.getByTestId('tx-row').first()).toContainText('Phở bò sáng');

    // Clear search
    await page.getByTestId('tx-search').fill('');
    await expect(page.getByTestId('tx-row')).toHaveCount(2);

    // Export CSV button triggers download
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('tx-export-csv').click(),
    ]);
    expect(download.suggestedFilename()).toContain('.csv');

    // Edit & delete transaction
    await page.getByTestId('tx-row').first().click();
    await expect(page.getByTestId('tx-sheet')).toBeVisible();
    await page.getByTestId('tx-note').fill('Đã chỉnh sửa');
    await page.getByTestId('tx-save').click();
    await expect(page.getByTestId('tx-sheet')).toBeHidden();
    await expect(page.getByTestId('tx-row').first()).toContainText('Đã chỉnh sửa');

    await page.getByTestId('tx-row').first().click();
    await page.getByTestId('tx-delete').click();
    await page.getByRole('button', { name: 'Xoá' }).last().click();
    await expect(page.getByTestId('tx-row')).toHaveCount(1);
  });
});
