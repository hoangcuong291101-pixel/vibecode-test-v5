import { expect, test } from '@playwright/test';
import { resetData, signInAs } from '../../../../tests/fixtures/session';

for (const [username, landing, links] of [['demo', /#\/schedule$/, 7], ['lan', /#\/$/, 5]] as const) {
  test(`U1 sign-in, menu by role, direct navigation and sign-out for ${username}`, async ({ page, isMobile }) => {
    await resetData(page);
    await page.goto('/#/settings');
    await expect(page.getByTestId('sign-in-form')).toBeVisible();
    await expect(page.getByTestId('auth-title')).toHaveText('Đăng nhập');
    await page.getByTestId('sign-in-username').fill(' ' + username.toUpperCase() + ' ');
    await page.getByTestId('sign-in-password').fill('demo123');
    await page.getByTestId('sign-in-submit').click();
    await expect(page).toHaveURL(landing);
    await page.goto('/#/settings');
    if (username === 'lan') {
      await expect(page.getByTestId('page-empty')).toHaveText(/Bạn không có quyền xem trang này\./);
      await expect(page.getByTestId('page-title')).toHaveText('Trang không khả dụng');
    } else await expect(page.getByTestId('page-title')).toHaveText('Cài đặt');
    await page.reload();
    await expect(page.getByTestId('topbar-notices')).toBeVisible();
    if (isMobile) {
      await expect(page.getByTestId('topbar-date')).toBeHidden();
      await page.getByTestId('topbar-menu').click();
    } else await expect(page.getByTestId('topbar-date')).toHaveText('Thứ Tư, 09/12/2026');
    const nav = page.getByRole('navigation', { name: 'Menu chính' });
    await expect(nav.getByRole('link')).toHaveCount(links);
    if (username === 'demo') {
      await expect(nav.locator('[data-test="sidebar-badge"][data-id="leave"]')).toHaveText('2');
      await expect(nav.locator('[data-test="sidebar-badge"][data-id="advances"]')).toHaveText('1');
      await expect(nav.locator('[data-test="sidebar-badge"][data-id="records"]')).toHaveText('1');
      await expect(page.getByTestId('topbar-unread')).toHaveText('3');
    } else await expect(nav.getByTestId('sidebar-badge')).toHaveCount(0);
    await page.getByTestId('sidebar-logout').click();
    await expect(page.getByTestId('sign-in-form')).toBeVisible();
    expect((await page.request.get('/api/auth/me')).status()).toBe(401);
  });
}

test('U2 empty fields, password visibility, rejected credentials and correction', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByTestId('sign-in-demo')).toContainText('demo123');
  await page.getByTestId('sign-in-username-help').click();
  await expect(page.getByRole('tooltip')).toContainText('Từ 3 đến 30 ký tự');
  await page.getByTestId('sign-in-password-help').click();
  await expect(page.getByRole('tooltip').last()).toContainText('Từ 6 đến 128 ký tự');
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-username')).toBeFocused();
  await expect(page.getByTestId('sign-in-username-error')).toHaveText('Vui lòng nhập tên đăng nhập.');
  await expect(page.getByTestId('sign-in-password-error')).toHaveText('Vui lòng nhập mật khẩu.');
  await page.getByTestId('sign-in-username').fill('lan');
  await expect(page.getByTestId('sign-in-username-error')).toBeEmpty();
  await page.getByTestId('sign-in-password').fill('wrong');
  await page.getByTestId('sign-in-password-toggle').click();
  await expect(page.getByTestId('sign-in-password')).toHaveAttribute('type', 'text');
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-error')).toHaveText('Tên đăng nhập hoặc mật khẩu không đúng');
  await expect(page.getByTestId('sign-in-password')).toHaveValue('');
  await expect(page.getByTestId('sign-in-password')).toBeFocused();
  await page.getByTestId('sign-in-password').fill('demo123');
  await expect(page.getByTestId('sign-in-error')).toBeEmpty();
  await page.getByTestId('sign-in-submit').dblclick();
  await expect(page).toHaveURL(/#\/$/);
});

test('password with newlines, 5-attempt lockout UI, and 401 redirect to sign-in', async ({ page, isMobile }) => {
  await resetData(page);
  await page.goto('/');
  await page.getByTestId('sign-in-username').fill('lan');
  await page.getByTestId('sign-in-password').fill('demo123\n');
  await page.getByTestId('sign-in-submit').click();
  await expect(page).toHaveURL(/#\/$/);

  if (isMobile) await page.getByTestId('topbar-menu').click();
  await page.getByTestId('sidebar-logout').click();
  await expect(page.getByTestId('sign-in-form')).toBeVisible();

  // 5-attempt lockout UI: even the right password is refused once locked
  for (let i = 0; i < 5; i++) {
    await page.getByTestId('sign-in-username').fill('huy');
    await page.getByTestId('sign-in-password').fill('wrongpass');
    await page.getByTestId('sign-in-submit').click();
    await expect(page.getByTestId('sign-in-error')).toContainText('không đúng');
  }
  await page.getByTestId('sign-in-username').fill('huy');
  await page.getByTestId('sign-in-password').fill('demo123');
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-error')).toHaveText('Tên đăng nhập hoặc mật khẩu không đúng');
  await expect(page.getByTestId('sign-in-form')).toBeVisible();

  // 401 redirect: sign in as demo, revoke session via API, trigger an API call -> redirects to sign-in
  await page.request.post('/api/test/reset');
  expect((await page.request.post('/api/auth/sign-in', { data: { username: 'demo', password: 'demo123' } })).ok()).toBe(true);
  await page.goto('/#/people');
  await page.reload();
  await expect(page.getByTestId('page-title')).toBeVisible();
  await page.goto('/#/people');
  await expect(page.locator('[data-test="people-row"][data-id="2"]')).toBeVisible();
  await page.request.post('/api/auth/sign-out');
  await page.locator('[data-test="people-row"][data-id="2"]').click();
  await page.getByTestId('employee-position').fill('Test');
  await page.getByTestId('employee-submit').click();
  await expect(page.getByTestId('sign-in-form')).toBeVisible();
});
