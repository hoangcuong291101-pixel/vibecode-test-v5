import { expect, it } from 'vitest';
import { signInSchema } from '../auth.schema';

it('R1 normalizes only the username and preserves the supplied password', () => {
  expect(signInSchema.parse({ username: ' Lan_01 ', password: ' a b ' }))
    .toEqual({ username: 'lan_01', password: ' a b ' });
});

it.each([
  [{ username: '  ', password: 'a' }, 'Vui lòng nhập tên đăng nhập.'],
  [{ username: 'lan', password: '' }, 'Vui lòng nhập mật khẩu.'],
  [[], 'Dữ liệu gửi lên không hợp lệ.'],
])('rejects invalid sign-in input %j', (input, message) => {
  const result = signInSchema.safeParse(input);
  expect(result.error?.issues[0].message).toBe(message);
});
