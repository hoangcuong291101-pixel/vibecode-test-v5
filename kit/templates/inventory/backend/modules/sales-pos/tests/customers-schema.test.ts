import { describe, expect, it } from 'vitest';
import { createCustomerSchema, normalizeCustomerPhone, updateCustomerSchema } from '../customers.schema';
import { UPDATE_EMPTY } from '../../../core/pure/common';
import { firstError } from '../../../core/tests/support/first-error';

describe('customer schemas', () => {
  it('R4: normalizes customer phone numbers according to customers §2 and §11', () => {
    expect(normalizeCustomerPhone('0912 345.678')).toBe('0912345678');
    expect(normalizeCustomerPhone('0283-822-1234')).toBe('02838221234');
    expect(normalizeCustomerPhone('   ')).toBe('');
    expect(normalizeCustomerPhone('+84912345678')).toBeNull();
    expect(normalizeCustomerPhone('01234567')).toBeNull(); // 8 digits
    expect(normalizeCustomerPhone('012345678901')).toBeNull(); // 12 digits
    expect(normalizeCustomerPhone('123456789')).toBeNull(); // not starting with 0
  });

  it('R4: validates customer create & update fields', () => {
    expect(firstError(createCustomerSchema, { name: '  ' })).toBe('Hãy nhập tên khách hàng.');
    expect(firstError(createCustomerSchema, { name: 'a'.repeat(101) })).toBe('Tên tối đa 100 ký tự.');
    expect(firstError(createCustomerSchema, { name: 'Chị Hoa', phone: '+84912345678' })).toBe(
      'Số điện thoại không hợp lệ.',
    );
    expect(firstError(updateCustomerSchema, {})).toBe(UPDATE_EMPTY);
    expect(updateCustomerSchema.safeParse({ name: 'Anh Bình' }).success).toBe(true);
  });
});
