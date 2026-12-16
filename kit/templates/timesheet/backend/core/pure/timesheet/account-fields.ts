import { z } from 'zod';

// New username / password (features/auth.md §2): used when the admin gives an employee an account (O1).
export const USERNAME_TAKEN = 'Tên đăng nhập đã có người dùng';
export const newUsername = z.string({ error: 'Vui lòng nhập tên đăng nhập.' }).trim().toLowerCase()
  .min(1, 'Vui lòng nhập tên đăng nhập.')
  .min(3, 'Tên đăng nhập cần ít nhất 3 ký tự.')
  .max(30, 'Tên đăng nhập tối đa 30 ký tự.')
  .regex(/^[a-z0-9._]+$/, 'Tên đăng nhập chỉ gồm chữ thường không dấu, số, dấu chấm và dấu gạch dưới.');
export const newPassword = z.string({ error: 'Vui lòng nhập mật khẩu.' })
  .min(1, 'Vui lòng nhập mật khẩu.')
  .refine(value => !/\s/.test(value), { message: 'Mật khẩu không được có khoảng trắng.', abort: true })
  .refine(value => /^[!-~]*$/.test(value), { message: 'Mật khẩu chỉ gồm chữ không dấu, số và ký hiệu trên bàn phím.', abort: true })
  .refine(value => value.length >= 6, { message: 'Mật khẩu cần ít nhất 6 ký tự.', abort: true })
  .refine(value => value.length <= 128, 'Mật khẩu tối đa 128 ký tự.');
