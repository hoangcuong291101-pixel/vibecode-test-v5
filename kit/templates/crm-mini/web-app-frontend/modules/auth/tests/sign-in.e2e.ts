import { expect, test } from '@playwright/test';
import { newAccount, watchWrites } from "../../../../tests/fixtures/app";

const GENERIC = 'Tên đăng nhập hoặc mật khẩu không đúng';

test('U1 ô trống, hiện mật khẩu và thông báo khi mật khẩu sai', async ({ page }) => {
  await page.goto('/#/sign-in');
  const password = page.getByTestId('sign-in-password');
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-username-error')).toHaveText('Vui lòng nhập tên đăng nhập.');
  await page.getByTestId('sign-in-username').fill('demo');
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-password-error')).toHaveText('Vui lòng nhập mật khẩu.');
  await password.fill('Sai123');
  await page.getByTestId('sign-in-password-toggle').click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByTestId('sign-in-password-toggle').click();
  await expect(password).toHaveAttribute('type', 'password');
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-error')).toHaveText(GENERIC);
  await expect(password).toHaveValue('');
});

test('khoá tài khoản sau năm lần sai', async ({ page }) => {
  const { username } = await newAccount(page);
  await page.request.post('/api/auth/sign-out');
  await page.goto('/#/sign-in');
  await page.getByTestId('sign-in-username').fill(username);
  const password = page.getByTestId('sign-in-password');
  for (const value of [...Array<string>(5).fill('Sai123'), 'demo123']) {
    await password.fill(value);
    await page.getByTestId('sign-in-submit').click();
    await expect(password).toHaveValue('');
    await expect(page.getByTestId('sign-in-error')).toHaveText(GENERIC);
  }
});

test('tải phiên thất bại và thử lại', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>((resolve) => { release = resolve; });
  await page.route('**/api/auth/me', async (route) => {
    await pending;
    await route.abort();
  }, { times: 1 });
  await page.goto('/#/');
  try {
    await expect(page.getByTestId('auth-loading')).toBeVisible();
  } finally {
    release();
  }
  await expect(page.getByTestId('auth-error')).toBeVisible();
  await page.getByTestId('auth-retry').click();
  await expect(page.getByTestId('sign-in-form')).toBeVisible();
});

test('ô trống hoặc chỉ có dấu cách: lỗi đúng ô, con trỏ về ô đầu, không gửi request', async ({ page }) => {
  await page.goto('/#/sign-in');
  await expect(page.getByTestId('auth-title')).toHaveText('Đăng nhập');
  await expect(page.getByLabel('Tên đăng nhập', { exact: true })).toBeVisible();
  await expect(page.getByTestId('sign-in-demo')).toHaveText('Tài khoản dùng thử: demo / demo123.');
  const writes = watchWrites(page);
  const username = page.getByTestId('sign-in-username');
  const password = page.getByTestId('sign-in-password');
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-username-error')).toHaveText('Vui lòng nhập tên đăng nhập.');
  await expect(page.getByTestId('sign-in-password-error')).toHaveText('Vui lòng nhập mật khẩu.');
  await expect(username).toBeFocused();
  await username.fill('   ');
  await expect(page.getByTestId('sign-in-username-error')).toHaveCount(0);
  await expect(page.getByTestId('sign-in-password-error')).toBeVisible();
  await password.fill('demo123');
  await expect(page.getByTestId('sign-in-password-error')).toHaveCount(0);
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-username-error')).toHaveText('Vui lòng nhập tên đăng nhập.');
  await expect(username).toBeFocused();
  await username.fill('demo');
  await password.fill('');
  await page.getByTestId('sign-in-submit').click();
  await expect(page.getByTestId('sign-in-password-error')).toHaveText('Vui lòng nhập mật khẩu.');
  await expect(password).toBeFocused();
  expect(writes).toEqual([]);
});

test('đăng nhập kiểm tra đúng ô trước khi gửi request', async ({ page }) => {
  const { username } = await newAccount(page);
  await page.request.post('/api/auth/sign-out');
  await page.goto('/#/sign-in');
  const writes = watchWrites(page);
  const name = page.getByTestId('sign-in-username');
  const password = page.getByTestId('sign-in-password');
  const submit = page.getByTestId('sign-in-submit');
  await name.fill('đê mô');
  await password.fill('123 123');
  await submit.click();
  await expect(page.getByTestId('sign-in-username-error')).toHaveText('Tên đăng nhập không đúng định dạng (ví dụ: abc123).');
  await expect(page.getByTestId('sign-in-password-error')).toHaveText('Mật khẩu không đúng định dạng (không được có khoảng trắng).');
  await expect(name).toBeFocused();
  await name.fill(username);
  for (const [value, message] of [
    ['démo123', 'Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).'],
    ['123456', 'Mật khẩu không đúng định dạng (cần có cả chữ và số, ví dụ: Abc123).'],
    ['12345', 'Mật khẩu cần ít nhất 6 ký tự.'],
    ['a'.repeat(126), 'Mật khẩu tối đa 125 ký tự.'],
  ]) {
    await password.fill(value);
    await submit.click();
    await expect(page.getByTestId('sign-in-password-error')).toHaveText(message);
    await expect(password).toBeFocused();
    await expect(password).toHaveValue(value);
  }
  expect(writes).toEqual([]);
  await password.fill('WrongPass123');
  await submit.click();
  await expect(page.getByTestId('sign-in-error')).toHaveText(GENERIC);
  await expect(password).toHaveValue('');
  expect(writes).toEqual(['POST /api/auth/sign-in']);
});
