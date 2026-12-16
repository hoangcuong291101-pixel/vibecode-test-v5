import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { fieldErrors, focusField, serverErrorField } from '../helpers/form-errors';

describe('web-app-frontend/core/helpers/form-errors', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('extracts first error per field and tracks firstField', () => {
    const schema = z.object({
      name: z.string().min(1, 'Thiếu tên').max(3, 'Quá dài'),
      nested: z.object({ code: z.string().min(2, 'Mã ngắn') }),
    });

    expect(fieldErrors(schema, { name: 'ab', nested: { code: 'xy' } })).toEqual({
      success: true,
      data: { name: 'ab', nested: { code: 'xy' } },
    });

    const bad = fieldErrors(schema, { name: '', nested: { code: 'x' } });
    expect(bad).toEqual({
      success: false,
      errors: { name: 'Thiếu tên', 'nested.code': 'Mã ngắn' },
      firstField: 'name',
    });

    const formLevel = z.string().min(1).refine(() => false, 'Lỗi chung');
    expect(fieldErrors(formLevel, 'ok')).toEqual({
      success: false,
      errors: { form: 'Lỗi chung' },
      firstField: undefined,
    });
  });

  it('maps known server error messages to fields and falls back to form', () => {
    const map = { 'Tên đã tồn tại': 'name' };
    expect(serverErrorField('Tên đã tồn tại', map)).toBe('name');
    expect(serverErrorField('Lỗi khác', map)).toBe('form');
  });

  it('focuses visible target element or nested interactive element', () => {
    vi.stubGlobal('CSS', { escape: (s: string) => s });

    const focusSpy = vi.fn();
    const visibleEl = {
      tabIndex: 0,
      getClientRects: () => [{}],
      focus: focusSpy,
    } as unknown as HTMLElement;

    const root = {
      querySelectorAll: vi.fn(() => [visibleEl] as unknown as NodeListOf<HTMLElement>),
    };

    focusField('name', { name: 'field-name' }, root);
    expect(focusSpy).toHaveBeenCalledTimes(1);

    const nestedBtnFocus = vi.fn();
    const containerEl = {
      tabIndex: -1,
      getClientRects: () => [{}],
      querySelector: vi.fn((sel: string) => (sel.includes('aria-pressed') ? { focus: nestedBtnFocus } : null)),
    } as unknown as HTMLElement;
    const root2 = {
      querySelectorAll: vi.fn(() => [containerEl] as unknown as NodeListOf<HTMLElement>),
    };
    focusField('color', { color: 'field-color' }, root2);
    expect(nestedBtnFocus).toHaveBeenCalledTimes(1);
  });
});
