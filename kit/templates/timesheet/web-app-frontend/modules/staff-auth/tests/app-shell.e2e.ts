import { expect, test } from '@playwright/test';
import { signInAs } from '../../../../tests/fixtures/session';

test('serves the Vietnamese app and health API from the same Worker', async ({ page, request }) => {
  await page.goto('/');
  await expect(page).toHaveTitle('Chấm công và tính lương');
  await expect(page.locator('html')).toHaveAttribute('lang', 'vi');
  await expect(page.locator('#root')).not.toBeEmpty();
  const health = await request.get('/api/health');
  expect(health.ok()).toBe(true);
  expect(await health.json()).toEqual({ ok: true });
});

test('theme mode persists via storage and mobile has no horizontal overflow across routes', async ({ page, isMobile }) => {
  await signInAs(page, 'demo', '/schedule');
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');
  await page.evaluate(() => localStorage.setItem('mode', 'dark'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'dark');
  await page.evaluate(() => localStorage.setItem('mode', 'light'));
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-mode', 'light');

  if (isMobile) {
    for (const path of ['/schedule', '/people', '/records', '/leave', '/advances', '/settings']) {
      await page.goto('/#' + path);
      await expect(page.getByTestId('page-title')).toBeVisible();
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
      expect(overflow, `horizontal overflow on ${path}`).toBe(false);
    }
  }
});
