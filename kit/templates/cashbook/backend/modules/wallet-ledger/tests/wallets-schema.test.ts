import { describe, expect, it } from 'vitest';
import { WALLET_COLORS } from '../../../core/pure/money';
import {
  WALLET_KINDS,
  createWalletSchema,
  updateWalletSchema,
} from '../wallets.schema';
import { INVALID, firstError, times } from '../../../core/tests/support/first-error';

describe('wallets schemas', () => {
  describe('createWalletSchema', () => {
    it('accepts valid wallet with defaults and trims name', () => {
      const parsed = createWalletSchema.parse({ name: '  Ví tiền mặt  ', kind: 'cash' });
      expect(parsed).toEqual({
        name: 'Ví tiền mặt',
        kind: 'cash',
        openingBalance: 0,
      });
    });

    it('accepts all WALLET_KINDS and WALLET_COLORS and negative openingBalance', () => {
      for (const kind of WALLET_KINDS) {
        expect(firstError(createWalletSchema, { name: 'Ví', kind })).toBeNull();
      }
      for (const color of WALLET_COLORS) {
        expect(firstError(createWalletSchema, { name: 'Ví', kind: 'bank', color, openingBalance: -50000 })).toBeNull();
      }
      expect(firstError(createWalletSchema, { name: times('ă', 50), kind: 'ewallet' })).toBeNull();
    });

    it('rejects missing/empty/too-long name, invalid kind/color, invalid openingBalance, non-object', () => {
      expect(firstError(createWalletSchema, null)).toBe(INVALID);
      expect(firstError(createWalletSchema, { name: '', kind: 'cash' })).toBe('Tên ví không được để trống.');
      expect(firstError(createWalletSchema, { name: '   ', kind: 'cash' })).toBe('Tên ví không được để trống.');
      expect(firstError(createWalletSchema, { name: times('a', 51), kind: 'cash' })).toBe('Tên ví tối đa 50 ký tự.');
      expect(firstError(createWalletSchema, { name: 'Ví', kind: 'goal' })).toBe('Loại ví không hợp lệ.');
      expect(firstError(createWalletSchema, { name: 'Ví', kind: 'crypto' })).toBe('Loại ví không hợp lệ.');
      expect(firstError(createWalletSchema, { name: 'Ví', kind: 'cash', color: 'w99' })).toBe('Màu không hợp lệ.');
      expect(firstError(createWalletSchema, { name: 'Ví', kind: 'cash', openingBalance: 1.5 })).toBe('Số dư ban đầu không hợp lệ.');
    });
  });

  describe('updateWalletSchema', () => {
    it('accepts partial updates including archived and empty object', () => {
      expect(firstError(updateWalletSchema, {})).toBeNull();
      expect(firstError(updateWalletSchema, { name: 'Mới', archived: true, color: 'w3', openingBalance: 1000 })).toBeNull();
    });

    it('rejects invalid archived, kind, color, name', () => {
      expect(firstError(updateWalletSchema, { archived: 'yes' })).toBe(INVALID);
      expect(firstError(updateWalletSchema, { kind: 'goal' })).toBe('Loại ví không hợp lệ.');
      expect(firstError(updateWalletSchema, { color: 'bad' })).toBe('Màu không hợp lệ.');
      expect(firstError(updateWalletSchema, { name: '' })).toBe('Tên ví không được để trống.');
    });
  });
});
