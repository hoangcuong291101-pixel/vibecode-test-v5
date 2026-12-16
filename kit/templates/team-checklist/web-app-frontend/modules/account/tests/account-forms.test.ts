import { describe, expect, it } from 'vitest';
import { passwordFormSchema } from '../account-forms';
import { fieldErrors } from '../../../core/helpers/form-errors';

const REPEAT = 'Mật khẩu nhập lại chưa khớp.';

function check(values: Record<string, unknown>) {
  return fieldErrors(passwordFormSchema, values);
}

describe('passwordFormSchema', () => {
  it('U1 accepts a matching repeat and drops it from the request body', () => {
    const result = check({ currentPassword: 'cu', newPassword: 'Moi123', repeatPassword: 'Moi123' });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data).toMatchObject({ currentPassword: 'cu', newPassword: 'Moi123' });
  });

  it.each([
    ['differs from the new password', 'Moi124'],
    ['is empty', ''],
    ['differs only by case', 'moi!23'],
    ['has an extra space', 'Moi123 '],
  ])('rejects a repeat that %s', (_, repeatPassword) => {
    const result = check({ currentPassword: 'cu', newPassword: 'Moi123', repeatPassword });
    expect(result.success ? undefined : result).toEqual({ success: false, errors: { repeatPassword: REPEAT }, firstField: 'repeatPassword' });
  });

  it('rejects a missing repeat with the same sentence', () => {
    const result = check({ currentPassword: 'cu', newPassword: 'Moi123' });
    expect(result.success ? undefined : result.errors).toEqual({ repeatPassword: REPEAT });
  });

  // The repeat is checked only once the new password itself is valid.
  it.each([
    ['empty', '', 'Vui lòng nhập mật khẩu mới.'],
    ['too short', 'abc12', 'Mật khẩu cần ít nhất 6 ký tự.'],
    ['with a space', 'abc 123', 'Mật khẩu không đúng định dạng (không được có khoảng trắng).'],
    ['with an accent', 'mậtkhẩu1', 'Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).'],
    ['too long', 'a'.repeat(126), 'Mật khẩu tối đa 125 ký tự.'],
  ])('reports only the new password when it is %s, even if the repeat differs', (_, newPassword, message) => {
    const result = check({ currentPassword: 'cu', newPassword, repeatPassword: 'khac!123' });
    expect(result.success ? undefined : result).toEqual({ success: false, errors: { newPassword: message }, firstField: 'newPassword' });
  });

  it('accepts the length boundaries 6 and 125 when the repeat matches', () => {
    for (const newPassword of ['Abc123', 'a'.repeat(124) + '1']) {
      expect(check({ currentPassword: 'cu', newPassword, repeatPassword: newPassword }).success).toBe(true);
    }
  });

  it('checks current → new → repeat and focuses the current password first', () => {
    const result = check({ currentPassword: '', newPassword: 'Moi123', repeatPassword: 'Moi124' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(result.errors).toEqual({ currentPassword: 'Vui lòng nhập mật khẩu hiện tại.', repeatPassword: REPEAT });
    expect(Object.keys(result.errors)).toEqual(['currentPassword', 'repeatPassword']);
    expect(result.firstField).toBe('currentPassword');
  });

  it('with every field empty, reports current and new but not the repeat', () => {
    const result = check({ currentPassword: '', newPassword: '', repeatPassword: '' });
    expect(result.success ? undefined : result).toEqual({
      success: false,
      errors: { currentPassword: 'Vui lòng nhập mật khẩu hiện tại.', newPassword: 'Vui lòng nhập mật khẩu mới.' },
      firstField: 'currentPassword',
    });
  });

  it('does not trim the current password', () => {
    expect(check({ currentPassword: ' ', newPassword: 'Moi123', repeatPassword: 'Moi123' }).success).toBe(true);
  });
});
