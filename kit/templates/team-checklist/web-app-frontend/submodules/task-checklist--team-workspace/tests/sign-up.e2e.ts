import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { describeInput, enter, expectFitsViewport, holdRequests, uniqueUsername, watchWrites } from "../../../../tests/fixtures/app";
import type { FieldInput } from "../../../../tests/fixtures/app";

type Field = 'username' | 'display-name' | 'password';

const fields: Field[] = ['display-name', 'username', 'password'];

async function fillForm(page: Page, values: Record<Field, FieldInput>) {
  for (const field of fields) await enter(page.getByTestId(`sign-up-${field}`), values[field]);
}

async function signUpThroughForm(page: Page, values: Record<Field, string>) {
  await page.request.post('/api/auth/sign-out');
  await page.goto('/#/sign-up');
  await fillForm(page, values);
  await page.getByTestId('sign-up-submit').click();
  await expect(page.getByTestId('my-tasks-title')).toBeVisible();
}

function randomName(length: number) {
  const letters = 'abcdefghijklmnopqrstuvwxyz0123456789';
  return Array.from({ length }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
}

test('đăng ký chuẩn hoá tên đăng nhập và vào danh sách trống', async ({ page }) => {
  await page.goto('/#/sign-in');
  await page.getByTestId('sign-in-to-sign-up').click();
  await expect(page.getByTestId('sign-up-form')).toBeVisible();
  await expect(page.getByTestId('auth-title')).toHaveText('Tạo tài khoản');
  await expect(page.getByTestId('auth-brand')).toBeVisible();
  await expect(page.getByLabel('Tên hiển thị')).toBeVisible();
  await expect(page.getByLabel('Tên đăng nhập')).toBeVisible();
  await expect(page.getByTestId('sign-up-to-sign-in')).toHaveText('Đăng nhập');
  await expect(page.getByTestId('sign-up-display-name-hint')).toContainText('50 ký tự');
  await expect(page.getByTestId('sign-up-username-hint')).toContainText('Chỉ gồm chữ thường không dấu và số');
  await expect(page.getByTestId('sign-up-username')).toHaveAttribute('placeholder', 'Ví dụ: abc123');
  await expect(page.getByTestId('sign-up-display-name')).toHaveAttribute('placeholder', 'Ví dụ: Nguyễn Minh Anh');
  await expect(page.getByTestId('sign-up-password')).toHaveAttribute('placeholder', 'Tạo mật khẩu');
  const rules = page.getByTestId('sign-up-password-hint');
  await expect(rules.getByRole('listitem')).toHaveText([
    'Từ 6 đến 125 ký tự',
    'Có cả chữ và số. Chữ có thể viết hoa hoặc viết thường',
    'Không dùng dấu, khoảng trắng hoặc ký tự đặc biệt',
  ]);
  await expect(rules.locator('svg')).toHaveCount(3);
  await expectFitsViewport(page);
  await page.getByTestId('sign-up-password').fill('Abc123');
  await page.getByTestId('sign-up-password-toggle').click();
  await expect(page.getByTestId('sign-up-password')).toHaveAttribute('type', 'text');
  await page.getByTestId('sign-up-password-toggle').click();
  await expect(page.getByTestId('sign-up-password')).toHaveAttribute('type', 'password');
  await page.getByTestId('sign-up-display-name').fill('  Ánh Đỗ 🧪  ');
  const username = uniqueUsername();
  await page.getByTestId('sign-up-username').fill(`  ${username.toUpperCase()}  `);
  await page.getByTestId('sign-up-submit').click();
  await expect(page.getByTestId('my-tasks-empty')).toContainText('Chưa có việc nào.');
  const me = await (await page.request.get('/api/auth/me')).json();
  expect(me.user).toMatchObject({ username, displayName: 'Ánh Đỗ 🧪' });
});

test('dòng đúng ở biên được nhận và tạo tài khoản', async ({ page }) => {
  const rows: Record<Field, string>[] = [
    { 'display-name': 'x'.repeat(50), username: randomName(3), password: 'abC123' },
    { 'display-name': '🧪'.repeat(50), username: `${randomName(8)}${'a'.repeat(22)}`, password: 'a'.repeat(124) + '1' },
    { 'display-name': 'Ánh Đỗ', username: `abc${randomName(8)}`, password: 'AbC12345' },
    { 'display-name': 'Ánh Đỗ', username: `${randomName(8)}123`, password: 'UPPER1' },
  ];
  for (const row of rows) {
    await test.step(`${row.username} / ${describeInput(row.password)}`, async () => {
      await signUpThroughForm(page, row);
      const me = await (await page.request.get('/api/auth/me')).json();
      expect(me.user).toMatchObject({ username: row.username, displayName: row['display-name'] });
      await page.request.post('/api/auth/sign-out');
      const signedIn = await page.request.post('/api/auth/sign-in', { data: { username: row.username, password: row.password } });
      expect(signedIn.status()).toBe(200);
    });
  }
});

test('bấm gửi hai lần chỉ gửi một request, nút báo đang tạo', async ({ page }) => {
  await page.goto('/#/sign-up');
  const writes = watchWrites(page);
  await fillForm(page, { 'display-name': 'Ánh Đỗ', username: uniqueUsername(), password: 'Abc123' });
  const release = await holdRequests(page, '**/api/auth/sign-up');
  await page.getByTestId('sign-up-submit').dblclick();
  await expect(page.getByTestId('sign-up-submit')).toHaveText('Đang tạo tài khoản…');
  await expect(page.getByTestId('sign-up-submit')).toBeDisabled();
  release();
  await expect(page.getByTestId('my-tasks-title')).toBeVisible();
  expect(writes).toEqual(['POST /api/auth/sign-up']);
});
