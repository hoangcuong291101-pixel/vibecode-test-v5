import { expect, test } from '@playwright/test';
import { expectFitsViewport, newAccount, signIn } from '../../../../tests/fixtures/app';

test.describe('overview & theme', () => {
  test('U1: demo user views overview, navigates all 8 screens cleanly, and toggles dark/light mode', async ({ page }) => {
    await signIn(page, 'demo', 'demo123');
    await expect(page.getByTestId('overview-title')).toHaveText('Tổng quan');
    await expect(page.getByTestId('kpi-balance')).toBeVisible();
    await expectFitsViewport(page);

    // Toggle theme mode
    const beforeMode = await page.evaluate(() => document.documentElement.getAttribute('data-mode'));
    await page.getByRole('button', { name: /^Chuyển sang giao diện/ }).click();
    const afterMode = await page.evaluate(() => document.documentElement.getAttribute('data-mode'));
    expect(afterMode).not.toBe(beforeMode);

    const routes = [
      { hash: '/#/transactions', title: 'Giao dịch' },
      { hash: '/#/wallets', title: 'Ví' },
      { hash: '/#/debts', title: 'Công nợ' },
      { hash: '/#/budgets', title: 'Ngân sách' },
      { hash: '/#/goals', title: 'Mục tiêu tiết kiệm' },
      { hash: '/#/reports', title: 'Báo cáo' },
      { hash: '/#/categories', title: 'Hạng mục' },
    ];

    for (const r of routes) {
      await page.goto(r.hash);
      await expect(page.getByTestId('page-title')).toHaveText(r.title);
      await expectFitsViewport(page);
    }
  });

  test('new user sees empty overview', async ({ page }) => {
    await newAccount(page);
    await page.goto('/#/');
    await expect(page.getByTestId('overview-empty')).toBeVisible();
  });
});
