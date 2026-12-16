import { z } from 'zod';
import { lengthOf } from './utils/text';

export const MIN_USERNAME_LENGTH = 3;
export const MAX_USERNAME_LENGTH = 30;
export const MAX_DISPLAY_NAME_LENGTH = 50;
export const MIN_PASSWORD_LENGTH = 6;
export const MAX_PASSWORD_LENGTH = 125;

export const USERNAME_EMPTY = 'Vui lòng nhập tên đăng nhập.';
export const USERNAME_TOO_SHORT = 'Tên đăng nhập cần ít nhất 3 ký tự.';
export const USERNAME_TOO_LONG = 'Tên đăng nhập tối đa 30 ký tự.';
export const USERNAME_FORMAT = 'Tên đăng nhập không đúng định dạng (ví dụ: abc123).';
export const PASSWORD_EMPTY = 'Vui lòng nhập mật khẩu.';

// Used on its own when checking an unchanged account username.
export const usernameInput = z.string({ error: USERNAME_EMPTY }).trim().min(1, USERNAME_EMPTY)
  .transform((name) => name.replace(/[A-Z]/g, (letter) => letter.toLowerCase()));

// Username shape for sign-up, sign-in and renaming.
export const usernameShape = z
  .string()
  .refine((value) => lengthOf(value) >= MIN_USERNAME_LENGTH, USERNAME_TOO_SHORT)
  .refine((value) => lengthOf(value) <= MAX_USERNAME_LENGTH, USERNAME_TOO_LONG)
  .regex(/^[a-z0-9]+$/, USERNAME_FORMAT);

export const newUsername = usernameInput.pipe(usernameShape);

export const displayName = z
  .string({ error: 'Vui lòng nhập tên hiển thị.' })
  .trim()
  .min(1, 'Vui lòng nhập tên hiển thị.')
  .refine((value) => lengthOf(value) <= MAX_DISPLAY_NAME_LENGTH, 'Tên hiển thị tối đa 50 ký tự.');

// Password rules for sign-up, sign-in and new passwords. Never trimmed. Order: empty → whitespace → characters → length → composition.
export function newPassword(emptyMessage = PASSWORD_EMPTY) {
  return z
    .string({ error: emptyMessage })
    .min(1, emptyMessage)
    .refine((value) => !/\s/.test(value), 'Mật khẩu không đúng định dạng (không được có khoảng trắng).')
    .refine((value) => /^[a-zA-Z0-9]*$/.test(value), 'Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).')
    .refine((value) => value.length >= MIN_PASSWORD_LENGTH, `Mật khẩu cần ít nhất ${MIN_PASSWORD_LENGTH} ký tự.`)
    .refine((value) => value.length <= MAX_PASSWORD_LENGTH, `Mật khẩu tối đa ${MAX_PASSWORD_LENGTH} ký tự.`)
    .refine((value) => /[a-zA-Z]/.test(value) && /[0-9]/.test(value),
      'Mật khẩu không đúng định dạng (cần có cả chữ và số, ví dụ: Abc123).');
}
