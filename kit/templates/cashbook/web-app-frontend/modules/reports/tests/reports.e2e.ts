import { expect, test } from '@playwright/test';
import { expectFitsViewport, signIn } from '../../../../tests/fixtures/app';

test.describe('reports screen', () => {
  test('U2: demo user views reports, switches between Chi and Thu, and changes period', async ({ page }) => {
    await signIn(page, 'demo', 'demo123');
    await page.goto('/#/reports');
    await expect(page.getByTestId('page-title')).toHaveText('Báo cáo');
    await expectFitsViewport(page);

    // Switch to category tab, then Chi -> Thu
    await page.getByRole('tab', { name: 'Theo hạng mục' }).click();
    await expect(page.getByText('Chi theo hạng mục')).toBeVisible();
    await page.getByRole('button', { name: 'Thu', exact: true }).click();
    await expect(page).toHaveURL(/kind=income/);

    // Shift period to previous month
    await page.getByRole('button', { name: 'Tháng trước' }).click();
    await expectFitsViewport(page);
  });
});
