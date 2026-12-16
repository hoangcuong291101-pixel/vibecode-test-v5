import { describe, expect, it } from 'vitest';
import { updateShopSettingsSchema } from '../shop-settings.schema';
import { firstError } from '../../../core/tests/support/first-error';

describe('shop-settings schemas', () => {
  it('R5: validates shop settings (size, footer lines, length)', () => {
    expect(
      updateShopSettingsSchema.safeParse({
        address: '12 Lê Lợi',
        phone: '0283 822 1234',
        receiptFooter: 'Dòng 1\nDòng 2\nDòng 3',
        receiptSize: 'k80',
      }).success,
    ).toBe(true);
    expect(firstError(updateShopSettingsSchema, { address: 'x'.repeat(201) })).toBe('Địa chỉ tối đa 200 ký tự.');
    expect(firstError(updateShopSettingsSchema, { phone: 'abc' })).toBe('Số điện thoại không hợp lệ.');
    expect(firstError(updateShopSettingsSchema, { receiptFooter: '1\n2\n3\n4' })).toBe(
      'Chân phiếu tối đa 200 ký tự và 3 dòng.',
    );
    expect(firstError(updateShopSettingsSchema, { receiptSize: 'a4' })).toBe('Dữ liệu gửi lên không hợp lệ.');
  });
});
