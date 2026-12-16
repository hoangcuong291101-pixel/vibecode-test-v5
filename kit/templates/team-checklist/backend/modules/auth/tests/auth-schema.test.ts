// Layer 1 (shared unit): every row of template_dev/features/auth.md §2 "Examples" through the zod schemas.
import { describe, expect, it } from 'vitest';
import { signInSchema, signUpSchema } from '../auth.schema';

const VALID = { username: 'qaten', displayName: 'QA Tên', password: 'qa123456' };

function firstError(schema: { safeParse: (v: unknown) => { success: boolean; error?: { issues: { message: string }[] } } }, value: unknown) {
  const result = schema.safeParse(value);
  return result.success ? null : result.error?.issues[0]?.message;
}

const USERNAME_SHAPE = 'Tên đăng nhập không đúng định dạng (ví dụ: abc123).';
const PASSWORD_SPACE = 'Mật khẩu không đúng định dạng (không được có khoảng trắng).';
const PASSWORD_CHARS = 'Mật khẩu không đúng định dạng (chỉ dùng chữ không dấu và số).';

describe('signUpSchema: username', () => {
  it('trims and lowercases', () => {
    expect(signUpSchema.parse({ ...VALID, username: ' AbcD1 ' }).username).toBe('abcd1');
  });
  it.each([
    ['', 'Vui lòng nhập tên đăng nhập.'],
    ['   ', 'Vui lòng nhập tên đăng nhập.'],
    ['ab', 'Tên đăng nhập cần ít nhất 3 ký tự.'],
    [' ab ', 'Tên đăng nhập cần ít nhất 3 ký tự.'],
    ['a'.repeat(31), 'Tên đăng nhập tối đa 30 ký tự.'],
    ['qa ten', USERNAME_SHAPE],
    ['qa\tten', USERNAME_SHAPE],
    ['qa.tên', USERNAME_SHAPE],
    ['qa.ten', USERNAME_SHAPE],
    ['qa_ten', USERNAME_SHAPE],
    ['Kten', USERNAME_SHAPE],
    ['abc@example.com', USERNAME_SHAPE],
    ['qa-ten', USERNAME_SHAPE],
    ['qa@ten', USERNAME_SHAPE],
    ['qa🧪ten', USERNAME_SHAPE],
    ['ｑａｔｅｎ', USERNAME_SHAPE],
    ['<b>qa</b>', USERNAME_SHAPE],
  ])('%j → %s', (username, message) => {
    expect(firstError(signUpSchema, { ...VALID, username })).toBe(message);
  });
  it.each(['123', 'abc', 'abc123', 'a'.repeat(30)])('%j is accepted', (username) => {
    expect(firstError(signUpSchema, { ...VALID, username })).toBeNull();
  });
});

describe('signUpSchema: password', () => {
  it.each(['abc123', 'a'.repeat(124) + '1', 'Abc456', 'ABC789'])('%j is accepted', (password) => {
    expect(firstError(signUpSchema, { ...VALID, password })).toBeNull();
  });
  it.each([
    ['', 'Vui lòng nhập mật khẩu.'],
    ['abcdef', 'Mật khẩu không đúng định dạng (cần có cả chữ và số, ví dụ: Abc123).'],
    ['123456', 'Mật khẩu không đúng định dạng (cần có cả chữ và số, ví dụ: Abc123).'],
    ['Abc!123', PASSWORD_CHARS],
    ['abc12', 'Mật khẩu cần ít nhất 6 ký tự.'],
    ['a', 'Mật khẩu cần ít nhất 6 ký tự.'],
    ['a'.repeat(126), 'Mật khẩu tối đa 125 ký tự.'],
    ['      ', PASSWORD_SPACE],
    [' abc123', PASSWORD_SPACE],
    ['abc123 ', PASSWORD_SPACE],
    ['abc 123', PASSWORD_SPACE],
    ['abc\t123', PASSWORD_SPACE],
    ['abc\n123', PASSWORD_SPACE],
    ['abc123\n', PASSWORD_SPACE],
    [' ' + 'a'.repeat(127), PASSWORD_SPACE],
    ['ábc123', PASSWORD_CHARS],
    ['matkhẩu1', PASSWORD_CHARS],
    ['Đ12345', PASSWORD_CHARS],
    ['ábc123', PASSWORD_CHARS],
    ['abc123🧪', PASSWORD_CHARS],
    ['пароль1', PASSWORD_CHARS],
    ['１２３４５６', PASSWORD_CHARS],
    ['abc123€', PASSWORD_CHARS],
    ['a'.repeat(127) + 'á', PASSWORD_CHARS],
  ])('%j → %s', (password, message) => {
    expect(firstError(signUpSchema, { ...VALID, password })).toBe(message);
  });
  it.each([[], 'not an object', null])('rejects a non-object payload', (value) => {
    expect(firstError(signUpSchema, value)).toBe('Dữ liệu gửi lên không hợp lệ.');
  });
  it('is never trimmed', () => {
    expect(signUpSchema.parse({ ...VALID, password: 'abc123' }).password).toBe('abc123');
  });
});

describe('signUpSchema: display name and order', () => {
  it('trims the display name', () => {
    expect(signUpSchema.parse({ ...VALID, displayName: ' Ánh Đỗ ' }).displayName).toBe('Ánh Đỗ');
  });
  it.each([
    ['', 'Vui lòng nhập tên hiển thị.'],
    ['   ', 'Vui lòng nhập tên hiển thị.'],
    ['x'.repeat(51), 'Tên hiển thị tối đa 50 ký tự.'],
    ['🧪'.repeat(51), 'Tên hiển thị tối đa 50 ký tự.'],
  ])('%j → %s', (displayName, message) => {
    expect(firstError(signUpSchema, { ...VALID, displayName })).toBe(message);
  });
  it.each(['x'.repeat(50), '🧪'.repeat(50)])('accepts 50 code points', (displayName) => {
    expect(firstError(signUpSchema, { ...VALID, displayName })).toBeNull();
  });
  it('reports username before display name before password', () => {
    expect(firstError(signUpSchema, { username: 'ab', displayName: '', password: ' ' })).toBe('Tên đăng nhập cần ít nhất 3 ký tự.');
    expect(firstError(signUpSchema, { ...VALID, displayName: '', password: ' ' })).toBe('Vui lòng nhập tên hiển thị.');
    const invalid = signUpSchema.safeParse({ username: 'ab', displayName: '', password: 'abc 1' });
    expect(invalid.error?.issues.map(({ path }) => path[0])).toContain('password');
  });
});

describe('signInSchema', () => {
  it('sign-in checks the same username and password rules as sign-up', () => {
    const invalid = signInSchema.safeParse({ username: 'đê mô', password: '123 123' });
    expect(invalid.error?.issues.find(({ path }) => path[0] === 'username')?.message).toBe(USERNAME_SHAPE);
    expect(invalid.error?.issues.find(({ path }) => path[0] === 'password')?.message).toBe(PASSWORD_SPACE);
    expect(firstError(signInSchema, { username: ' ', password: '123456' })).toBe('Vui lòng nhập tên đăng nhập.');
    expect(firstError(signInSchema, { username: 'demo', password: '' })).toBe('Vui lòng nhập mật khẩu.');
    expect(signInSchema.parse({ username: ' DEMO ', password: 'oldA12' })).toEqual({
      username: 'demo', password: 'oldA12',
    });
  });
});

describe('remaining auth rows', () => {
  it('accepts a 6-character password and stores a display name with markup literally', () => {
    expect(firstError(signUpSchema, { ...VALID, password: 'abC123' })).toBeNull();
    expect(signUpSchema.parse({ ...VALID, displayName: '<b>qa</b>' }).displayName).toBe('<b>qa</b>');
  });
  it.each(['qa\nten', 'qa\u00a0ten', 'qa\u0301'])('username %j is refused by the shape rule', (username) => {
    expect(firstError(signUpSchema, { ...VALID, username })).toBe(USERNAME_SHAPE);
  });
  it.each([[], 'text', null])('signInSchema body %j → invalid data', (body) => {
    expect(firstError(signInSchema, body)).toBe('Dữ liệu gửi lên không hợp lệ.');
  });
});
