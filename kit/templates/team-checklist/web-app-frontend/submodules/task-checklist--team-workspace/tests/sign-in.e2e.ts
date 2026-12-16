import { expect, test } from '@playwright/test';
import { expectFitsViewport, holdRequests, signIn, watchWrites } from "../../../../tests/fixtures/app";

test('trang bảo vệ, đăng nhập và giữ phiên khi tải lại', async ({ page }) => {
  await page.goto('/#/account');
  await expect(page.getByTestId('sign-in-form')).toBeVisible();
  await expect(page.getByTestId('sign-in-to-sign-up')).toHaveText('Tạo tài khoản');
  await expect(page.getByText('Tài khoản dùng thử: demo / demo123.')).toBeVisible();
  await expectFitsViewport(page);
  const usernameHelp = page.getByTestId('sign-in-username-help');
  await usernameHelp.focus();
  await expect(page.getByRole('tooltip')).toContainText('Từ 3 đến 30 ký tự');
  await expect(page.getByRole('tooltip')).not.toContainText('abc123');
  await expect(page.getByTestId('sign-in-username')).toHaveAttribute('placeholder', 'Ví dụ: abc123');
  await expect(page.getByTestId('sign-in-password')).toHaveAttribute('placeholder', 'Nhập mật khẩu');
  await page.keyboard.press('Escape');
  await expect(page.getByRole('tooltip')).toHaveCount(0);
  const passwordHelp = page.getByTestId('sign-in-password-help');
  if (test.info().project.name === 'mobile') await passwordHelp.tap();
  else await passwordHelp.hover();
  await expect(page.getByRole('tooltip')).toContainText('Từ 6 đến 125 ký tự');
  await expect(page.getByRole('tooltip')).toContainText('Có cả chữ và số');
  await signIn(page, ' DEMO ');
  await page.reload();
  await expect(page.getByTestId('my-tasks-title')).toBeVisible();
});

test('bấm đăng nhập hai lần chỉ gửi một request, nút báo đang đăng nhập', async ({ page }) => {
  await page.goto('/#/sign-in');
  const writes = watchWrites(page);
  await page.getByTestId('sign-in-username').fill('demo');
  await page.getByTestId('sign-in-password').fill('demo123');
  const release = await holdRequests(page, '**/api/auth/sign-in');
  await page.getByTestId('sign-in-submit').dblclick();
  await expect(page.getByTestId('sign-in-submit')).toHaveText('Đang đăng nhập…');
  await expect(page.getByTestId('sign-in-submit')).toBeDisabled();
  release();
  await expect(page.getByTestId('my-tasks-title')).toBeVisible();
  expect(writes).toEqual(['POST /api/auth/sign-in']);
});
