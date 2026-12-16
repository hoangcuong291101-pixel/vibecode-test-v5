import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

// Resets the sample data, then signs in through the API (fast) and opens a page.
export async function resetData(page: Page) {
  const response = await page.request.post('/api/test/reset');
  expect(response.ok()).toBe(true);
}
export async function signInAs(page: Page, username: string, path = '/') {
  await resetData(page);
  const response = await page.request.post('/api/auth/sign-in', { data: { username, password: 'demo123' } });
  expect(response.ok()).toBe(true);
  await page.goto('/#' + path);
  await expect(page.getByTestId('page-title')).toBeVisible();
}
