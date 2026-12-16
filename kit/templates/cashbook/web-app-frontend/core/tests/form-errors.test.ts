import { describe, expect, it } from 'vitest';
import { signInSchema, signUpSchema } from 'backend/contract';
import { fieldErrors, serverErrorField } from '../helpers/form-errors';

describe('fieldErrors', () => {
  it('returns the first error per field and focuses the first invalid field', () => {
    const result = fieldErrors(signUpSchema, {
      username: 'a',
      displayName: '   ',
      password: '123',
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.firstField).toBe('username');
      expect(result.errors.username).toBe('Tên đăng nhập cần ít nhất 3 ký tự.');
      expect(result.errors.displayName).toBe('Vui lòng nhập tên hiển thị.');
      expect(result.errors.password).toBe('Mật khẩu cần ít nhất 6 ký tự.');
    }
  });

  it('returns parsed data when valid', () => {
    const result = fieldErrors(signInSchema, {
      username: ' Demo ',
      password: 'demo123',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data).toEqual({ username: 'demo', password: 'demo123' });
    }
  });
});

describe('serverErrorField', () => {
  it('maps server error messages to fields or form', () => {
    expect(serverErrorField('Tên đăng nhập đã có người dùng', { 'Tên đăng nhập đã có người dùng': 'username' })).toBe('username');
    expect(serverErrorField('Lỗi khác', { 'Tên đăng nhập đã có người dùng': 'username' })).toBe('form');
  });
});
