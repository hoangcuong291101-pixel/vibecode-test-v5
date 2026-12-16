import { expect, test } from '@playwright/test';
import { signInAs } from '../../../../tests/fixtures/session';

test('U1 notification bell: open, mark one read and follow its link, mark all', async ({ page }) => {
  await signInAs(page, 'demo');
  await page.getByTestId('topbar-notices').click();
  await expect(page.getByTestId('notices-group').first()).toHaveText('Hôm nay');
  await expect(page.getByTestId('notices-row')).toHaveCount(6);
  await page.locator('[data-test="notices-row"][data-id="3"]').click();
  await expect(page).toHaveURL(/#\/leave$/);
  await expect(page.getByTestId('topbar-unread')).toHaveText('2');
  await page.getByTestId('topbar-notices').click();
  await page.getByTestId('notices-notices-read').click();
  await expect(page.getByTestId('topbar-unread')).toHaveCount(0);
  await expect(page.getByTestId('notices-cancel')).toHaveText('Đóng');
  await page.keyboard.press('Escape');
  await expect(page.getByTestId('notices-sheet')).toHaveCount(0);
});

test('U2 notification bell follows the notify setting; empty bell for an employee', async ({ page }) => {
  const signIn = async (username: string, path: string) => {
    expect((await page.request.post('/api/auth/sign-in', { data: { username, password: 'demo123' } })).ok()).toBe(true);
    await page.goto('/#' + path);
    await page.reload(); // the app keeps the signed-in person until a full load
    await expect(page.getByTestId('page-title')).toBeVisible();
  };
  await signInAs(page, 'huy', '/');
  await page.getByTestId('topbar-notices').click();
  await expect(page.getByTestId('notices-empty')).toContainText('Chưa có thông báo nào.');
  await expect(page.getByTestId('notices-notices-read')).toHaveCount(0);
  await page.getByTestId('notices-cancel').click();
  await page.getByTestId('clock-clock-in').click();
  await expect(page.getByTestId('clock-clock-out')).toBeVisible();

  await signIn('demo', '/schedule');
  await expect(page.getByTestId('topbar-unread')).toHaveText('4');
  await page.getByTestId('topbar-notices').click();
  await expect(page.getByTestId('notices-row').first()).toContainText('Đỗ Quang Huy đã vào');
  await expect(page.getByTestId('notices-group').nth(1)).toHaveText('Trước đó');
  await page.keyboard.press('Escape');

  await page.goto('/#/settings?group=notify');
  await page.getByTestId('settings-clock').uncheck({ force: true });
  await page.locator('[data-test="settings-submit"][data-id="setNotify"]').click();
  await expect(page.locator('.toast[data-front="true"]')).toHaveText('Đã lưu cài đặt.');

  // Huy clocks out an hour later: the clock kind is off, so the admin bell does not change.
  await signIn('huy', '/');
  const out = await page.request.post('/api/clock/out', { headers: { 'x-test-now': '2026-12-09T09:15' } });
  expect(out.ok()).toBe(true);
  await signIn('demo', '/schedule');
  await expect(page.getByTestId('topbar-unread')).toHaveText('4');
  await page.getByTestId('topbar-notices').click();
  await expect(page.getByTestId('notices-row').filter({ hasText: 'đã ra ca' })).toHaveCount(0);
});
