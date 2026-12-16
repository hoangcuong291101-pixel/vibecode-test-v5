import { z } from 'zod';

// Existing accounts can have legacy passwords. Sign-in preserves every character.
export const signInSchema = z.object({
  username: z.string({ error: 'Vui lòng nhập tên đăng nhập.' })
    .trim().min(1, 'Vui lòng nhập tên đăng nhập.').toLowerCase(),
  password: z.string({ error: 'Vui lòng nhập mật khẩu.' }).min(1, 'Vui lòng nhập mật khẩu.'),
}, { error: 'Dữ liệu gửi lên không hợp lệ.' });

export type SignInInput = z.output<typeof signInSchema>;
