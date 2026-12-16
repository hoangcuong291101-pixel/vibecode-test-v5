import { expect, test } from '@playwright/test';
import { newAccount, newWorkspace, uniqueUsername } from '../../../../tests/fixtures/app';

test('U6 chủ cửa hàng tạo tài khoản nhân viên, rồi đăng nhập được bằng tài khoản đó', async ({ page }) => {
  await newAccount(page, 'Chủ Cửa Hàng');
  await newWorkspace(page, 'Cửa hàng Tạo TK');
  await page.goto('/#/settings?tab=members');
  await page.getByTestId('settings-create-account').click();

  // Form rỗng: báo lỗi dưới ô, chưa gửi gì.
  await page.getByTestId('account-submit').click();
  await expect(page.getByTestId('account-display-name-error')).toBeVisible();

  const username = uniqueUsername();
  await page.getByTestId('account-display-name').fill('Nhân viên mới');
  await page.getByTestId('account-username').fill(username);
  await page.getByTestId('account-password').fill('Matkhau123');
  await page.getByTestId('account-submit').click();
  const row = page.locator('[data-test="settings-member-row"]', { hasText: `@${username}` });
  await expect(row).toBeVisible();
  await expect(row.getByTestId('account-reset-password')).toBeVisible();

  await page.request.post('/api/auth/sign-out');
  await page.reload();
  await page.goto('/#/sign-in');
  await page.getByTestId('sign-in-username').fill(username);
  await page.getByTestId('sign-in-password').fill('Matkhau123');
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-submit')).toHaveCount(0);
  const me = await page.request.get('/api/auth/me');
  expect(((await me.json()) as { user: { username: string } }).user.username).toBe(username);
});
