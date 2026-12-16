// HR e2e helpers (template-owned): shared fixtures plus a sign-in that waits for the HR dashboard.
import { expect, type Page } from '@playwright/test';

export { expectFitsViewport, newAccount, showSidebar } from '../../../tests/fixtures/app';

export async function signIn(page: Page, username = 'demo', password = 'demo123') {
  await page.goto('/#/sign-in');
  await page.getByTestId('sign-in-username').fill(username);
  await page.getByTestId('sign-in-password').fill(password);
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('dashboard-title')).toBeVisible();
}
