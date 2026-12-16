import { expect, request, test } from '@playwright/test';
import { inWorkspace, newAccount, newWorkspace, uniqueUsername } from "../../../../tests/fixtures/app";

test('U2 tạo tài khoản, đặt lại mật khẩu, khoá và mở khoá', async ({ page, baseURL }) => {
  await newAccount(page);
  const workspace = await newWorkspace(page);
  await page.goto(`/#/teams/${workspace.id}?tab=members`);
  await page.getByTestId('team-members-invite').click();
  await page.getByTestId('team-invite-mode-create').click();

  // Empty form: errors under the fields, nothing sent.
  await page.getByTestId('team-account-submit').click();
  await expect(page.getByTestId('team-account-display-name-error')).toBeVisible();
  await expect(page.getByTestId('team-account-username-error')).toBeVisible();
  await expect(page.getByTestId('team-account-password-error')).toBeVisible();

  const username = uniqueUsername();
  await page.getByTestId('team-account-display-name').fill('Nhân viên mới');
  await page.getByTestId('team-account-username').fill(username);
  await page.getByTestId('team-account-password').fill('Matkhau123');
  await page.getByTestId('team-account-submit').click();
  const row = page.locator('[data-test="team-members-row"]', { hasText: `@${username}` });
  await expect(row).toBeVisible();

  const signIn = async (password: string) => {
    const api = await request.newContext({ baseURL });
    const response = await api.post('/api/auth/sign-in', { data: { username, password } });
    const body = (await response.json().catch(() => ({}))) as { error?: string };
    await api.dispose();
    return { status: () => response.status(), error: body.error };
  };
  expect((await signIn('Matkhau123')).status()).toBe(200);

  // Reset password.
  await row.getByTestId('team-members-menu').click();
  await page.getByTestId('team-members-reset-password').click();
  await page.getByTestId('team-reset-password-submit').click();
  await expect(page.getByTestId('team-reset-password-input-error')).toBeVisible();
  await page.getByTestId('team-reset-password-input').fill('Moi456789');
  await page.getByTestId('team-reset-password-submit').click();
  await expect(page.getByTestId('team-reset-password-dialog')).toHaveCount(0);
  expect((await signIn('Matkhau123')).status()).toBe(401);
  expect((await signIn('Moi456789')).status()).toBe(200);

  // Lock, then unlock.
  await row.getByTestId('team-members-menu').click();
  await page.getByTestId('team-members-lock').click();
  await page.getByTestId('team-account-status-submit').click();
  await expect(row.getByTestId('team-members-disabled')).toBeVisible();
  const locked = await signIn('Moi456789');
  expect(locked.status()).toBe(401);
  expect(locked.error).toBe('Tài khoản đã bị khoá. Hãy liên hệ người quản lý.');

  await row.getByTestId('team-members-menu').click();
  await page.getByTestId('team-members-unlock').click();
  await page.getByTestId('team-account-status-submit').click();
  await expect(row.getByTestId('team-members-disabled')).toHaveCount(0);
  expect((await signIn('Moi456789')).status()).toBe(200);
});

test('U2 tên đăng nhập trùng báo lỗi dưới ô tên đăng nhập', async ({ page }) => {
  const { username } = await newAccount(page);
  const workspace = await newWorkspace(page);
  await page.goto(`/#/teams/${workspace.id}?tab=members`);
  await page.getByTestId('team-members-invite').click();
  await page.getByTestId('team-invite-mode-create').click();
  await page.getByTestId('team-account-display-name').fill('Người trùng tên');
  await page.getByTestId('team-account-username').fill(username);
  await page.getByTestId('team-account-password').fill('Matkhau123');
  await page.getByTestId('team-account-submit').click();
  await expect(page.getByTestId('team-account-username-error')).toBeVisible();
});

test('U2 người đăng ký tự do không có thao tác đặt lại mật khẩu', async ({ page }) => {
  await newAccount(page);
  const workspace = await newWorkspace(page);
  const other = await request.newContext({ baseURL: test.info().project.use.baseURL });
  const username = uniqueUsername();
  await other.post('/api/auth/sign-up', { data: { username, displayName: 'Tự đăng ký', password: 'demo123' } });
  const invite = await page.request.post('/api/workspace/invitations', { headers: inWorkspace(workspace.id), data: { username } });
  const { id } = (await invite.json()) as { id: number };
  await other.patch(`/api/invitations/${id}`, { data: { action: 'accept' } });
  await other.dispose();
  await page.goto(`/#/teams/${workspace.id}?tab=members`);
  const row = page.locator('[data-test="team-members-row"]', { hasText: `@${username}` });
  await row.getByTestId('team-members-menu').click();
  await expect(page.getByTestId('team-members-remove')).toBeVisible();
  await expect(page.getByTestId('team-members-reset-password')).toHaveCount(0);
  await expect(page.getByTestId('team-members-lock')).toHaveCount(0);
});
