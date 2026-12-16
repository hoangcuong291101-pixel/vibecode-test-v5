import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { describeInput, enter, uniqueUsername, watchWrites } from "../../../../tests/fixtures/app";
import type { FieldInput } from "../../../../tests/fixtures/app";

type Field = 'username' | 'display-name' | 'password';

const USERNAME_SHAPE = 'Tên đăng nhập không đúng định dạng (ví dụ: abc123).';
const PASSWORD_SPACE = 'Mật khẩu không đúng định dạng (không được có khoảng trắng).';
const PASSWORD_CHARS = 'Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).';

// Every refused row of features/auth.md §2 Examples that can be typed or pasted into the form.
const refusedRows: [Field, FieldInput, string][] = [
  ['username', '', 'Vui lòng nhập tên đăng nhập.'],
  ['username', '   ', 'Vui lòng nhập tên đăng nhập.'],
  ['username', 'ab', 'Tên đăng nhập cần ít nhất 3 ký tự.'],
  ['username', ' ab ', 'Tên đăng nhập cần ít nhất 3 ký tự.'],
  ['username', 'a'.repeat(31), 'Tên đăng nhập tối đa 30 ký tự.'],
  ...['qa ten', 'qa\tten', 'qa.tên', 'qa.ten', 'qa_ten', 'abc@example.com', 'qa-ten', 'qa@ten', 'qa🧪ten', 'ｑａｔｅｎ', '<b>qa</b>'].map(
    (input): [Field, FieldInput, string] => ['username', input, USERNAME_SHAPE],
  ),
  ['display-name', '', 'Vui lòng nhập tên hiển thị.'],
  ['display-name', '   ', 'Vui lòng nhập tên hiển thị.'],
  ['display-name', 'x'.repeat(51), 'Tên hiển thị tối đa 50 ký tự.'],
  ['display-name', '🧪'.repeat(51), 'Tên hiển thị tối đa 50 ký tự.'],
  ['password', '', 'Vui lòng nhập mật khẩu.'],
  ['password', 'abcdef', 'Mật khẩu không đúng định dạng (cần có cả chữ và số, ví dụ: Abc123).'],
  ['password', 'Abc!123', PASSWORD_CHARS],
  ['password', 'abc12', 'Mật khẩu cần ít nhất 6 ký tự.'],
  ['password', 'a', 'Mật khẩu cần ít nhất 6 ký tự.'],
  ['password', 'a'.repeat(126), 'Mật khẩu tối đa 125 ký tự.'],
  ...['      ', ' abc123', 'abc123 ', 'abc 123', 'abc\t123', { paste: 'abc\n123' }, ` ${'a'.repeat(127)}`].map(
    (input): [Field, FieldInput, string] => ['password', input, PASSWORD_SPACE],
  ),
  ...['ábc123', 'matkhẩu1', 'Đ12345', 'ábc123', 'abc123🧪', 'пароль1', '１２３４５６', 'abc123€', `${'a'.repeat(127)}á`].map(
    (input): [Field, FieldInput, string] => ['password', input, PASSWORD_CHARS],
  ),
];

const fields: Field[] = ['display-name', 'username', 'password'];

async function fillForm(page: Page, values: Record<Field, FieldInput>) {
  for (const field of fields) await enter(page.getByTestId(`sign-up-${field}`), values[field]);
}

test('mọi dòng sai của Examples: lỗi đúng ô, con trỏ về ô sai, không gửi request', async ({ page }) => {
  await page.goto('/#/sign-up');
  const writes = watchWrites(page);
  const defaults: Record<Field, string> = { username: uniqueUsername(), 'display-name': 'Ánh Đỗ', password: 'Abc123' };
  for (const [field, input, message] of refusedRows) {
    await test.step(`${field} ${describeInput(input)}`, async () => {
      await fillForm(page, { ...defaults, [field]: input });
      await page.getByTestId('sign-up-submit').click();
      await expect(page.getByTestId(`sign-up-${field}-error`)).toHaveText(message);
      await expect(page.getByTestId(`sign-up-${field}`)).toBeFocused();
      for (const other of fields.filter((name) => name !== field)) await expect(page.getByTestId(`sign-up-${other}-error`)).toHaveCount(0);
    });
  }
  expect(writes).toEqual([]);
});

test('sai nhiều ô: mỗi ô một lỗi, con trỏ về tên đăng nhập, gõ lại xoá lỗi ô đó', async ({ page }) => {
  await page.goto('/#/sign-up');
  const writes = watchWrites(page);
  await fillForm(page, { 'display-name': '', username: 'ab', password: 'abc 1' });
  await page.getByTestId('sign-up-submit').click();
  await expect(page.getByTestId('sign-up-username-error')).toHaveText('Tên đăng nhập cần ít nhất 3 ký tự.');
  await expect(page.getByTestId('sign-up-display-name-error')).toHaveText('Vui lòng nhập tên hiển thị.');
  await expect(page.getByTestId('sign-up-password-error')).toHaveText(PASSWORD_SPACE);
  await expect(page.getByTestId('sign-up-username')).toBeFocused();
  await page.getByTestId('sign-up-username').pressSequentially('c');
  await expect(page.getByTestId('sign-up-username-error')).toHaveCount(0);
  await expect(page.getByTestId('sign-up-display-name-error')).toBeVisible();
  await expect(page.getByTestId('sign-up-password-error')).toBeVisible();
  await page.getByTestId('sign-up-password').fill('abc123');
  await expect(page.getByTestId('sign-up-password-error')).toHaveCount(0);
  expect(writes).toEqual([]);
});

test('tên đăng nhập đã có (khác hoa thường): câu của máy chủ dưới ô tên đăng nhập', async ({ page }) => {
  await page.goto('/#/sign-up');
  const writes = watchWrites(page);
  await fillForm(page, { 'display-name': 'Ánh Đỗ', username: ' DeMo ', password: 'Abc123' });
  await page.getByTestId('sign-up-submit').click();
  await expect(page.getByTestId('sign-up-username-error')).toHaveText('Tên đăng nhập đã có người dùng');
  await expect(page.getByTestId('sign-up-username')).toBeFocused();
  expect(writes).toEqual(['POST /api/auth/sign-up']);
});

test('U2 hiển thị nhóm mời và khoá tên đăng nhập của lời mời', async ({ page }) => {
  await page.route('**/api/auth/invitation-preview', route => route.fulfill({
    json: { username: 'nguoimoi', workspaceName: 'Nhóm thử' },
  }));
  await page.goto(`/#/sign-up?invite=00000000-0000-0000-0000-000000000000.${'0'.repeat(64)}`);
  await expect(page.getByTestId('sign-up-invite-team')).toContainText('Nhóm thử');
  await expect(page.getByTestId('sign-up-username')).toHaveValue('nguoimoi');
  await expect(page.getByTestId('sign-up-username')).toHaveAttribute('readonly', '');
});
