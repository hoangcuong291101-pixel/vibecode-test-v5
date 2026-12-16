import { expect, test } from '@playwright/test';
import { uniqueUsername } from '../../../../tests/fixtures/app';
import { signIn } from '../../../core/tests/hr-app';

test('U4 quản trị tạo tài khoản, rồi đăng nhập được bằng tài khoản đó', async ({ page }) => {
  await signIn(page, 'demo', 'demo123');
  await page.goto('/#/settings/members');
  await page.getByTestId('settings-create-account').click();

  // Form rỗng: báo lỗi dưới ô, chưa gửi gì.
  await page.getByTestId('account-submit').click();
  await expect(page.getByTestId('account-display-name-error')).toBeVisible();

  const username = uniqueUsername();
  await page.getByTestId('account-display-name').fill('Nhân sự mới');
  await page.getByTestId('account-username').fill(username);
  await page.getByTestId('account-password').fill('Matkhau123');
  await page.getByTestId('account-submit').click();
  const row = page.locator('[data-test="settings-member-row"]', { hasText: `@${username}` });
  await expect(row).toBeVisible();
  await expect(row.getByTestId('account-reset-password')).toBeVisible();

  await page.request.post('/api/auth/sign-out');
  await signIn(page, username, 'Matkhau123');
});
