import { describe, expect, it } from 'vitest';
import {
  DEBT_KINDS,
  createDebtSchema,
  createPaymentSchema,
  updateDebtSchema,
} from '../debts.schema';
import { INVALID, firstError, times } from '../../../core/tests/support/first-error';

describe('debts schemas', () => {
  const validDebt = {
    kind: 'lend',
    counterparty: 'Minh',
    principal: 500_000,
    startDate: '2026-04-01',
  };

  describe('createDebtSchema', () => {
    it('accepts valid lend/borrow debts with optional dueDate, walletId, note', () => {
      for (const kind of DEBT_KINDS) {
        const parsed = createDebtSchema.parse({ ...validDebt, kind, counterparty: '  Minh  ' });
        expect(parsed.counterparty).toBe('Minh');
        expect(parsed.note).toBe('');
      }
      expect(firstError(createDebtSchema, { ...validDebt, dueDate: '2026-04-01', walletId: 1, note: times('a', 200) })).toBeNull();
      expect(firstError(createDebtSchema, { ...validDebt, dueDate: null, walletId: null })).toBeNull();
      expect(firstError(createDebtSchema, { ...validDebt, counterparty: times('ă', 80) })).toBeNull();
    });

    it('rejects invalid kind, counterparty, principal, dates, dueDate before startDate, note, walletId', () => {
      expect(firstError(createDebtSchema, null)).toBe(INVALID);
      expect(firstError(createDebtSchema, { ...validDebt, kind: 'other' })).toBe('Loại khoản nợ không hợp lệ.');
      expect(firstError(createDebtSchema, { ...validDebt, counterparty: '' })).toBe('Tên người vay / cho vay không được để trống.');
      expect(firstError(createDebtSchema, { ...validDebt, counterparty: times('a', 81) })).toBe('Tên tối đa 80 ký tự.');
      expect(firstError(createDebtSchema, { ...validDebt, principal: 0 })).toBe('Số tiền phải lớn hơn 0.');
      expect(firstError(createDebtSchema, { ...validDebt, startDate: 'bad' })).toBe('Ngày không hợp lệ.');
      expect(firstError(createDebtSchema, { ...validDebt, dueDate: '2026-03-31' })).toBe('Hạn trả phải sau ngày bắt đầu.');
      expect(firstError(createDebtSchema, { ...validDebt, note: times('a', 201) })).toBe('Ghi chú tối đa 200 ký tự.');
      expect(firstError(createDebtSchema, { ...validDebt, walletId: 0 })).toBe('Vui lòng chọn ví.');
    });
  });

  describe('updateDebtSchema', () => {
    it('accepts partial updates and rejects invalid fields', () => {
      expect(firstError(updateDebtSchema, {})).toBeNull();
      expect(firstError(updateDebtSchema, { counterparty: 'Lan', principal: 200_000, dueDate: null, note: 'ok' })).toBeNull();
      expect(firstError(updateDebtSchema, { counterparty: '' })).toBe('Tên người vay / cho vay không được để trống.');
      expect(firstError(updateDebtSchema, { principal: -10 })).toBe('Số tiền phải lớn hơn 0.');
    });
  });

  describe('createPaymentSchema', () => {
    it('accepts valid payment and rejects invalid fields', () => {
      const parsed = createPaymentSchema.parse({ amount: 100_000, date: '2026-04-10', walletId: 1 });
      expect(parsed.note).toBe('');
      expect(firstError(createPaymentSchema, { amount: 0, date: '2026-04-10', walletId: 1 })).toBe('Số tiền phải lớn hơn 0.');
      expect(firstError(createPaymentSchema, { amount: 100, date: 'bad', walletId: 1 })).toBe('Ngày không hợp lệ.');
      expect(firstError(createPaymentSchema, { amount: 100, date: '2026-04-10', walletId: 0 })).toBe('Vui lòng chọn ví.');
    });
  });
});
