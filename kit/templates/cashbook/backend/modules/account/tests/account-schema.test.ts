import { describe, expect, it } from 'vitest';
import { changePasswordSchema, profileSchema, profileSchemaFor } from '../account.schema';
import { firstError, INVALID } from '../../../core/tests/support/first-error';

const USERNAME_SHAPE = 'Tên đăng nhập không đúng định dạng (ví dụ: abc123).';
const PASSWORD_SPACE = 'Mật khẩu không đúng định dạng (không được có khoảng trắng).';
const PASSWORD_CHARS = 'Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).';

const PASSWORD_ROWS: [string, string | null][] = [
  ['abc123', null], ['abC123', null], ['a'.repeat(124) + '1', null], ['Abc456', null], ['ABC789', null],
  ['abc12', 'Mật khẩu cần ít nhất 6 ký tự.'], ['a', 'Mật khẩu cần ít nhất 6 ký tự.'], ['a'.repeat(126), 'Mật khẩu tối đa 125 ký tự.'],
  ...['      ', ' abc123', 'abc123 ', 'abc 123', 'abc\t123', 'abc\n123', ' ' + 'a'.repeat(127)].map((value): [string, string] => [value, PASSWORD_SPACE]),
  ...['ábc123', 'matkhẩu1', 'Đ12345', 'a\u0301bc123', 'abc123🧪', 'пароль1', '１２３４５６', 'abc123€', 'a'.repeat(127) + 'á']
    .map((value): [string, string] => [value, PASSWORD_CHARS]),
];

describe('account schemas', () => {
  it('change password uses the new-password rules', () => {
    expect(firstError(changePasswordSchema, { currentPassword: '', newPassword: 'abc123' })).toBe('Vui lòng nhập mật khẩu hiện tại.');
    expect(firstError(changePasswordSchema, { currentPassword: 'x', newPassword: '' })).toBe('Vui lòng nhập mật khẩu mới.');
    expect(firstError(changePasswordSchema, { currentPassword: 'x', newPassword: 'abc 123' })).toBe(PASSWORD_SPACE);
  });

  it('profile needs at least one field', () => {
    expect(firstError(profileSchema, {})).toBe('Không có thông tin nào để cập nhật.');
    expect(firstError(profileSchema, { displayName: ' Mới ' })).toBeNull();
  });

  it.each(PASSWORD_ROWS)('new password %j', (newPassword, message) => {
    expect(firstError(changePasswordSchema, { currentPassword: 'old secret', newPassword })).toBe(message);
  });

  it('the current password is never shape-checked', () => {
    expect(changePasswordSchema.parse({ currentPassword: 'old secret', newPassword: 'Moi123' })).toEqual({
      currentPassword: 'old secret', newPassword: 'Moi123',
    });
  });

  it('display name rows of account-settings', () => {
    expect(profileSchema.parse({ displayName: ' Thu Hà ' })).toEqual({ displayName: 'Thu Hà' });
    for (const displayName of ['', '   ']) expect(firstError(profileSchema, { displayName })).toBe('Vui lòng nhập tên hiển thị.');
    for (const displayName of ['x'.repeat(50), '🧪'.repeat(50)]) expect(firstError(profileSchema, { displayName })).toBeNull();
    for (const displayName of ['x'.repeat(51), '🧪'.repeat(51)]) expect(firstError(profileSchema, { displayName })).toBe('Tên hiển thị tối đa 50 ký tự.');
  });

  it.each([[], 'text', null])('account bodies %j → invalid data', (body) => {
    for (const schema of [profileSchema, changePasswordSchema]) expect(firstError(schema, body)).toBe(INVALID);
  });
});

describe('profileSchemaFor uses the shared auth field rules', () => {
  const schema = profileSchemaFor('legacy-hyphen');

  it('allows an unchanged legacy name and normalises new names', () => {
    expect(schema.parse({ username: 'legacy-hyphen' })).toEqual({ username: 'legacy-hyphen' });
    expect(schema.parse({ username: ' ThuHA ', displayName: ' Thu Hà ' })).toEqual({
      username: 'thuha', displayName: 'Thu Hà',
    });
  });

  it.each([
    ['', 'Vui lòng nhập tên đăng nhập.'],
    ['   ', 'Vui lòng nhập tên đăng nhập.'],
    ['ab', 'Tên đăng nhập cần ít nhất 3 ký tự.'],
    ['a'.repeat(31), 'Tên đăng nhập tối đa 30 ký tự.'],
    ...['thu ha', 'thu.hà', 'thu.ha', 'thu_ha', 'thu-ha', 'thu@ha', 'thu🧪', 'ｔｈｕｈａ'].map((value) => [value, USERNAME_SHAPE]),
  ])('rejects invalid changed names', (username, message) => {
    expect(firstError(schema, { username })).toBe(message);
  });

  it('checks the display name first when both fields fail', () => {
    expect(firstError(schema, { displayName: '', username: 'ab' })).toBe('Vui lòng nhập tên hiển thị.');
  });
});
