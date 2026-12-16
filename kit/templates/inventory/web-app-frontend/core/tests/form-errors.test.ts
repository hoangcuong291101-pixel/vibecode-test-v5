import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { fieldErrors, serverErrorField } from '../helpers/form-errors';

describe('form-errors helpers', () => {
  const schema = z
    .object({
      name: z.string().min(1, 'Thiếu tên').max(10, 'Tên quá dài'),
      price: z.number().min(0, 'Giá âm'),
    })
    .refine((v) => v.name !== 'bad', { message: 'Lỗi chung' });

  it('returns success and parsed data when valid', () => {
    const res = fieldErrors(schema, { name: 'Cà phê', price: 10000 });
    expect(res).toEqual({ success: true, data: { name: 'Cà phê', price: 10000 } });
  });

  it('collects first error per field and tracks firstField', () => {
    const res = fieldErrors(schema, { name: '', price: -5 });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.errors).toEqual({ name: 'Thiếu tên', price: 'Giá âm' });
      expect(res.firstField).toBe('name');
    }
  });

  it('maps root-level refine errors to "form" and keeps firstField undefined', () => {
    const res = fieldErrors(schema, { name: 'bad', price: 100 });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.errors).toEqual({ form: 'Lỗi chung' });
      expect(res.firstField).toBeUndefined();
    }
  });

  it('serverErrorField maps known messages and falls back to "form"', () => {
    const map = { 'Tên đã tồn tại': 'name', 'SĐT trùng': 'phone' };
    expect(serverErrorField('SĐT trùng', map)).toBe('phone');
    expect(serverErrorField('Lỗi khác', map)).toBe('form');
    expect(serverErrorField('toString', map)).toBe('form');
  });
});
