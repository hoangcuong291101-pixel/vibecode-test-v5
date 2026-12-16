import { describe, expect, it, vi } from 'vitest';
import { signInSchema } from 'backend/contract';
import { fieldErrors, focusField, serverErrorField } from '../helpers/form-errors';

describe('fieldErrors', () => {
  it('reports both required fields in display order', () => {
    expect(fieldErrors(signInSchema, { password: '', username: ' ' })).toEqual({
      success: false, firstField: 'username',
      errors: { username: 'Vui lòng nhập tên đăng nhập.', password: 'Vui lòng nhập mật khẩu.' },
    });
  });
});

describe('serverErrorField', () => {
  const map = { 'Tên đăng nhập đã có người dùng': 'username', 'Mật khẩu sai': 'password' };

  it('maps known server error messages to their field and falls back to form', () => {
    expect(serverErrorField('Tên đăng nhập đã có người dùng', map)).toBe('username');
    expect(serverErrorField('Lỗi không xác định', map)).toBe('form');
    expect(serverErrorField('toString', map)).toBe('form');
  });
});

describe('focusField', () => {
  it('focuses a visible element directly when tabIndex >= 0, or its inner control otherwise', () => {
    if (!globalThis.CSS) {
      (globalThis as unknown as { CSS: { escape: (s: string) => string } }).CSS = { escape: (s) => s };
    }
    const directFocus = vi.fn();
    const hiddenFocus = vi.fn();
    const pressedFocus = vi.fn();
    const fallbackFocus = vi.fn();

    const makeRoot = (map: Record<string, unknown[]>) => ({
      querySelectorAll: (selector: string) => {
        const key = /\[data-test="([^"]+)"\]/.exec(selector)?.[1] ?? '';
        return (map[key] ?? []) as never;
      },
    });

    const ids = { username: 'sign-in-username', role: 'person-role', group: 'person-group' };
    focusField('username', ids, makeRoot({
      'sign-in-username': [
        { getClientRects: () => [], tabIndex: 0, focus: hiddenFocus },
        { getClientRects: () => [{}], tabIndex: 0, focus: directFocus },
      ],
    }));
    expect(hiddenFocus).not.toHaveBeenCalled();
    expect(directFocus).toHaveBeenCalledTimes(1);

    focusField('role.0', ids, makeRoot({
      'person-role': [{
        getClientRects: () => [{}],
        tabIndex: -1,
        focus: vi.fn(),
        querySelector: (q: string) => (q.includes('aria-pressed="true"') ? { focus: pressedFocus } : null),
      }],
    }));
    expect(pressedFocus).toHaveBeenCalledTimes(1);

    focusField('group', ids, makeRoot({
      'person-group': [{
        getClientRects: () => [{}],
        tabIndex: -1,
        focus: vi.fn(),
        querySelector: (q: string) => (q.includes('button, input') ? { focus: fallbackFocus } : null),
      }],
    }));
    expect(fallbackFocus).toHaveBeenCalledTimes(1);

    focusField(undefined, ids, makeRoot({}));
    focusField('missing', ids, makeRoot({}));
  });
});
