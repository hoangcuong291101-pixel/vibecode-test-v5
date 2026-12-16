import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { describeInput, enter, expectFitsViewport, holdRequests, newAccount, signIn, uniqueUsername, watchWrites } from "../../../../tests/fixtures/app";
import type { FieldInput } from "../../../../tests/fixtures/app";
import { canvasImage, emptyImage, paddedPng, pdfAsPng, svgImage, testGif, testImage, truncatedPng } from "../../../../tests/fixtures/image";

const USERNAME_SHAPE = 'Tên đăng nhập không đúng định dạng (ví dụ: abc123).';
const PASSWORD_SPACE = 'Mật khẩu không đúng định dạng (không được có khoảng trắng).';
const PASSWORD_CHARS = 'Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).';
const REPEAT = 'Mật khẩu nhập lại chưa khớp.';
const NOT_AN_IMAGE = 'Chỉ nhận ảnh JPG, PNG, WEBP hoặc GIF.';

type ProfileField = 'display-name' | 'username';
type PasswordField = 'current-password' | 'new-password' | 'repeat-password';

// features/account-settings.md §2 Examples, refused rows that can be typed.
const profileRows: [ProfileField, string, string][] = [
  ['display-name', '', 'Vui lòng nhập tên hiển thị.'],
  ['display-name', '   ', 'Vui lòng nhập tên hiển thị.'],
  ['display-name', 'x'.repeat(51), 'Tên hiển thị tối đa 50 ký tự.'],
  ['display-name', '🧪'.repeat(51), 'Tên hiển thị tối đa 50 ký tự.'],
  ['username', '', 'Vui lòng nhập tên đăng nhập.'],
  ['username', '   ', 'Vui lòng nhập tên đăng nhập.'],
  ['username', 'ab', 'Tên đăng nhập cần ít nhất 3 ký tự.'],
  ['username', 'a'.repeat(31), 'Tên đăng nhập tối đa 30 ký tự.'],
  ...['thu ha', 'thu.hà', 'thu.ha', 'thu_ha', 'thu-ha', 'thu@ha', 'thu🧪', 'ｔｈｕｈａ'].map((input): [ProfileField, string, string] => ['username', input, USERNAME_SHAPE]),
];

// New password: every password row of auth §2 Examples (repeat typed the same), plus current and repeat rows.
const newPasswordRows: [FieldInput, string][] = [
  ['', 'Vui lòng nhập mật khẩu mới.'],
  ['abc12', 'Mật khẩu cần ít nhất 6 ký tự.'],
  ['a', 'Mật khẩu cần ít nhất 6 ký tự.'],
  ['a'.repeat(126), 'Mật khẩu tối đa 125 ký tự.'],
  ...['      ', ' abc123', 'abc123 ', 'abc 123', 'abc\t123', { paste: 'abc\n123' }, ` ${'a'.repeat(127)}`].map((input): [FieldInput, string] => [input, PASSWORD_SPACE]),
  ...['ábc123', 'matkhẩu1', 'Đ12345', 'ábc123', 'abc123🧪', 'пароль1', '１２３４５６', 'abc123€', `${'a'.repeat(127)}á`].map((input): [FieldInput, string] => [input, PASSWORD_CHARS]),
];

const passwordFields: PasswordField[] = ['current-password', 'new-password', 'repeat-password'];

async function fillPasswords(page: Page, values: Record<PasswordField, FieldInput>) {
  for (const field of passwordFields) await enter(page.getByTestId(`account-${field}`), values[field]);
}

async function expectOnlyError(page: Page, fields: readonly string[], field: string, message: string) {
  await expect(page.getByTestId(`account-${field}-error`)).toHaveText(message);
  await expect(page.getByTestId(`account-${field}`)).toBeFocused();
  for (const other of fields.filter((name) => name !== field)) await expect(page.getByTestId(`account-${other}-error`)).toHaveCount(0);
}

test('hồ sơ, đổi mật khẩu và đăng nhập lại bằng thông tin mới', async ({ page }) => {
  const { username } = await newAccount(page);
  await page.goto('/#/account');
  await expect(page.getByTestId('account-title')).toBeVisible();
  for (const label of ['Tên hiển thị', 'Tên đăng nhập', 'Mật khẩu hiện tại', 'Mật khẩu mới', 'Nhập lại mật khẩu mới']) {
    await expect(page.getByLabel(label, { exact: true })).toBeVisible();
  }
  await expect(page.getByTestId('account-username')).toHaveValue(username);
  await page.getByTestId('account-display-name').fill(' Thu Hà ');
  const updated = uniqueUsername();
  await page.getByTestId('account-username').fill(` ${updated.toUpperCase()} `);
  await page.getByTestId('account-profile-submit').click();
  await expect(page.getByTestId('account-username')).toHaveValue(updated);
  await expect(page.getByTestId('account-profile-name')).toHaveText('Thu Hà');
  await expect(page.getByTestId('account-profile-username')).toHaveText(`@${updated}`);
  await page.getByTestId('account-current-password').fill('demo123');
  await page.getByTestId('account-current-password-toggle').click();
  await expect(page.getByTestId('account-current-password')).toHaveAttribute('type', 'text');
  await page.getByTestId('account-new-password').fill('Mk12345');
  await page.getByTestId('account-repeat-password').fill('Mk12345');
  await page.getByTestId('account-password-submit').click();
  await expect(page.getByTestId('account-new-password')).toHaveValue('');
  await page.getByTestId('account-sign-out').click();
  await signIn(page, updated, 'Mk12345');
});

test('hồ sơ: mọi dòng sai của Examples hiện lỗi đúng ô và không gửi request', async ({ page }) => {
  await newAccount(page);
  await page.goto('/#/account');
  const writes = watchWrites(page);
  const fields: ProfileField[] = ['display-name', 'username'];
  const defaults: Record<ProfileField, string> = { 'display-name': 'Thu Hà', username: uniqueUsername() };
  for (const [field, input, message] of profileRows) {
    await test.step(`${field} ${describeInput(input)}`, async () => {
      for (const name of fields) await page.getByTestId(`account-${name}`).fill(name === field ? input : defaults[name]);
      await page.getByTestId('account-profile-submit').click();
      await expectOnlyError(page, fields, field, message);
    });
  }
  await test.step('sai cả hai ô, gõ lại xoá lỗi ô đó', async () => {
    await page.getByTestId('account-display-name').fill('   ');
    await page.getByTestId('account-username').fill('ab');
    await page.getByTestId('account-profile-submit').click();
    await expect(page.getByTestId('account-display-name-error')).toHaveText('Vui lòng nhập tên hiển thị.');
    await expect(page.getByTestId('account-username-error')).toHaveText('Tên đăng nhập cần ít nhất 3 ký tự.');
    await expect(page.getByTestId('account-display-name')).toBeFocused();
    await page.getByTestId('account-username').pressSequentially('c');
    await expect(page.getByTestId('account-username-error')).toHaveCount(0);
    await expect(page.getByTestId('account-display-name-error')).toBeVisible();
  });
  expect(writes).toEqual([]);
});

test('hồ sơ: dòng đúng ở biên được lưu, tên đã có hiện câu máy chủ dưới ô, bấm hai lần một request', async ({ page }) => {
  await newAccount(page);
  await page.goto('/#/account');
  const writes = watchWrites(page);
  for (const name of ['x'.repeat(50), '🧪'.repeat(50)]) {
    await test.step(describeInput(name), async () => {
      await page.getByTestId('account-display-name').fill(name);
      await page.getByTestId('account-profile-submit').click();
      await expect(page.getByTestId('account-profile-name')).toHaveText(name);
    });
  }
  await page.getByTestId('account-username').fill('DEMO');
  await page.getByTestId('account-profile-submit').click();
  await expect(page.getByTestId('account-username-error')).toHaveText('Tên đăng nhập đã có người dùng');
  await expect(page.getByTestId('account-username')).toBeFocused();
  await page.getByTestId('account-username').pressSequentially('x');
  await expect(page.getByTestId('account-username-error')).toHaveCount(0);
  expect(writes).toEqual(Array(3).fill('PATCH /api/account'));

  writes.length = 0;
  const updated = uniqueUsername();
  await page.getByTestId('account-username').fill(updated);
  const release = await holdRequests(page, '**/api/account');
  await page.getByTestId('account-profile-submit').dblclick();
  await expect(page.getByTestId('account-profile-submit')).toHaveText('Đang lưu…');
  release();
  await expect(page.getByTestId('account-profile-username')).toHaveText(`@${updated}`);
  expect(writes).toEqual(['PATCH /api/account']);
});

test('đổi mật khẩu: mọi dòng sai của Examples hiện lỗi đúng ô và không gửi request', async ({ page }) => {
  await newAccount(page);
  await page.goto('/#/account');
  const writes = watchWrites(page);
  await test.step('mật khẩu hiện tại trống', async () => {
    await fillPasswords(page, { 'current-password': '', 'new-password': 'Moi123', 'repeat-password': 'Moi123' });
    await page.getByTestId('account-password-submit').click();
    await expectOnlyError(page, passwordFields, 'current-password', 'Vui lòng nhập mật khẩu hiện tại.');
  });
  for (const [input, message] of newPasswordRows) {
    await test.step(`mật khẩu mới ${describeInput(input)}`, async () => {
      await fillPasswords(page, { 'current-password': 'demo123', 'new-password': input, 'repeat-password': typeof input === 'string' ? input : input.paste });
      await page.getByTestId('account-password-submit').click();
      await expectOnlyError(page, passwordFields, 'new-password', message);
    });
  }
  for (const repeat of ['Moi124', '']) {
    await test.step(`nhập lại ${describeInput(repeat)}`, async () => {
      await fillPasswords(page, { 'current-password': 'demo123', 'new-password': 'Moi123', 'repeat-password': repeat });
      await page.getByTestId('account-password-submit').click();
      await expectOnlyError(page, passwordFields, 'repeat-password', REPEAT);
    });
  }
  // The repeat check runs once the other fields pass (helpers/account-forms.ts), so two fields here.
  await test.step('sai hai ô, gõ lại xoá lỗi ô đó', async () => {
    await fillPasswords(page, { 'current-password': '', 'new-password': 'abc 1', 'repeat-password': 'abc 1' });
    await page.getByTestId('account-password-submit').click();
    await expect(page.getByTestId('account-current-password-error')).toHaveText('Vui lòng nhập mật khẩu hiện tại.');
    await expect(page.getByTestId('account-new-password-error')).toHaveText(PASSWORD_SPACE);
    await expect(page.getByTestId('account-repeat-password-error')).toHaveCount(0);
    await expect(page.getByTestId('account-current-password')).toBeFocused();
    await page.getByTestId('account-current-password').pressSequentially('d');
    await expect(page.getByTestId('account-current-password-error')).toHaveCount(0);
    await expect(page.getByTestId('account-new-password-error')).toBeVisible();
    await page.getByTestId('account-new-password').fill('abc123');
    await expect(page.getByTestId('account-new-password-error')).toHaveCount(0);
  });
  expect(writes).toEqual([]);
});

test('đổi mật khẩu: sai mật khẩu hiện tại dưới ô, dòng đúng ở biên được nhận, bấm hai lần một request', async ({ page }) => {
  const { username } = await newAccount(page);
  await page.goto('/#/account');
  const writes = watchWrites(page);
  await fillPasswords(page, { 'current-password': 'sai-mat-khau', 'new-password': 'Moi123', 'repeat-password': 'Moi123' });
  await page.getByTestId('account-password-submit').click();
  await expect(page.getByTestId('account-current-password-error')).toHaveText('Mật khẩu hiện tại không đúng.');
  await expect(page.getByTestId('account-current-password')).toBeFocused();
  await page.getByTestId('account-current-password').fill('demo123');
  await expect(page.getByTestId('account-current-password-error')).toHaveCount(0);
  expect(writes).toEqual(['POST /api/account/password']);

  let current = 'demo123';
  for (const next of ['abC123', 'a'.repeat(124) + '1', 'UPPER1']) {
    await test.step(describeInput(next), async () => {
      writes.length = 0;
      await fillPasswords(page, { 'current-password': current, 'new-password': next, 'repeat-password': next });
      const release = await holdRequests(page, '**/api/account/password');
      await page.getByTestId('account-password-submit').dblclick();
      await expect(page.getByTestId('account-password-submit')).toHaveText('Đang đổi…');
      release();
      await expect(page.getByTestId('account-new-password')).toHaveValue('');
      await expect(page.getByTestId('account-password-error')).toHaveCount(0);
      expect(writes).toEqual(['POST /api/account/password']);
      current = next;
    });
  }
  await page.request.post('/api/auth/sign-out');
  const signedIn = await page.request.post('/api/auth/sign-in', { data: { username, password: current } });
  expect(signedIn.status()).toBe(200);
});

test('giao diện tối được giữ sau tải lại và chủ nhóm không thể rời nhóm', async ({ page }) => {
  await signIn(page);
  await page.goto('/#/account');
  await expect(page.getByTestId('account-theme-status')).toHaveText('Đang dùng giao diện sáng');
  await page.getByTestId('account-theme').click();
  await expect(page.getByTestId('account-theme-status')).toHaveText('Đang dùng giao diện tối');
  await page.reload();
  await expect(page.getByTestId('account-theme-status')).toHaveText('Đang dùng giao diện tối');
  await expect(page.getByTestId('account-team').filter({ hasText: 'Phòng Marketing' }).getByRole('button', { name: 'Rời nhóm' })).toBeDisabled();
  await expectFitsViewport(page);
});

test('đổi ảnh đại diện bằng mỗi loại ảnh nhận được và xoá ảnh', async ({ page }) => {
  await newAccount(page, 'Ảnh thử');
  await page.goto('/#/account');
  const writes = watchWrites(page);
  const avatar = page.getByTestId('account-avatar-change').locator('..').locator('img');
  const images = [testImage, testGif, await canvasImage(page, 'image/jpeg'), await canvasImage(page, 'image/webp')];
  for (const image of images) {
    await test.step(image.name, async () => {
      const before = (await avatar.count()) ? await avatar.getAttribute('src') : null;
      await page.getByTestId('account-avatar-input').setInputFiles(image);
      await expect(avatar).toHaveAttribute('src', /^\/api\/files\/\d+$/);
      await expect(avatar).not.toHaveAttribute('src', before ?? '');
      await expect.poll(() => avatar.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(256);
    });
  }
  expect(writes.filter((write) => write === 'POST /api/uploads')).toHaveLength(images.length);
  await page.getByTestId('account-avatar-remove').click();
  await expect(avatar).toHaveCount(0);
});

test('ảnh sai bị chặn trước khi tải lên, câu lỗi cạnh ảnh, chọn ảnh đúng xoá lỗi', async ({ page }) => {
  await newAccount(page, 'Ảnh sai');
  await page.goto('/#/account');
  const writes = watchWrites(page);
  const rows = [
    [emptyImage, 'Vui lòng chọn một tệp.'],
    [svgImage, NOT_AN_IMAGE],
    [pdfAsPng, NOT_AN_IMAGE],
    [truncatedPng, NOT_AN_IMAGE],
    [paddedPng(2 * 1024 * 1024 + 1), 'Ảnh tối đa 2 MB.'],
  ] as const;
  for (const [file, message] of rows) {
    await test.step(file.name, async () => {
      await page.getByTestId('account-avatar-input').setInputFiles(file);
      await expect(page.getByTestId('account-avatar-error')).toHaveText(message);
      await expect(page.getByTestId('account-avatar-change')).toBeFocused();
    });
  }
  expect(writes).toEqual([]);
  await page.getByTestId('account-avatar-input').setInputFiles(testImage);
  await expect(page.getByTestId('account-avatar-error')).toHaveCount(0);
  await expect(page.getByTestId('account-avatar-change').locator('..').locator('img')).toHaveAttribute('src', /^\/api\/files\/\d+$/);
});
