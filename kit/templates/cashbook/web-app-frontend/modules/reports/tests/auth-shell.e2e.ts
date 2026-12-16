import { expect, test } from '@playwright/test';
import { newAccount, uniqueUsername, watchWrites } from '../../../../tests/fixtures/app';

test.describe('auth flows', () => {
  test('U4: validates sign-in form on client without sending request and shows error on wrong password', async ({ page }) => {
    await page.goto('/#/sign-in');
    const writes = watchWrites(page);

    await page.getByTestId('sign-in-submit').click();
    await expect(page.getByTestId('sign-in-username-error')).toBeVisible();
    expect(writes).toHaveLength(0);

    await page.getByTestId('sign-in-username').fill('demo');
    await page.getByTestId('sign-in-password').fill('Wrong123');
    await page.getByTestId('sign-in-submit').click();
    await expect(page.getByTestId('sign-in-error')).toBeVisible();
  });

  test('signs up a new user, lands on overview, signs out, and redirects to sign-in on 401', async ({ page }) => {
    const username = uniqueUsername();
    await page.goto('/#/sign-up');
    await page.getByTestId('sign-up-username').fill(username);
    await page.getByTestId('sign-up-display-name').fill('Người Dùng Mới');
    await page.getByTestId('sign-up-password').fill('TestPass123');
    await page.getByTestId('sign-up-submit').click();

    await expect(page.getByTestId('overview-title')).toHaveText('Tổng quan');
    await expect(page.getByTestId('overview-empty')).toBeVisible();

    // Sign out (desktop sidebar or mobile drawer)
    const openMenu = page.getByTestId('app-open-menu');
    if (await openMenu.isVisible()) {
      await openMenu.click();
      await page.getByTestId('app-drawer').getByTestId('sidebar-sign-out').click();
    } else {
      await page.getByTestId('app-sidebar').getByTestId('sidebar-sign-out').click();
    }
    await expect(page.getByTestId('auth-title')).toBeVisible();

    // Sign in again, then clear session cookie -> next API call triggers 401 redirect to sign-in
    await newAccount(page, 'Test 401');
    await page.goto('/#/');
    await page.context().clearCookies();
    await page.goto('/#/wallets');
    await expect(page.getByTestId('sign-in-form')).toBeVisible();
  });
});
