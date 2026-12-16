import { describe, expect, it } from 'vitest';
import { createTransactionSchema, updateTransactionSchema } from '../transactions.schema';
import { INVALID, firstError, times } from '../../../core/tests/support/first-error';

describe('transactions schemas', () => {
  const validExpense = {
    type: 'expense',
    amount: 50000,
    walletId: 1,
    categoryId: 2,
    date: '2026-04-01',
  };

  const validTransfer = {
    type: 'transfer',
    amount: 100000,
    walletId: 1,
    toWalletId: 2,
    date: '2026-04-01',
  };

  describe('createTransactionSchema', () => {
    it('accepts valid income, expense, and transfer with default note', () => {
      expect(createTransactionSchema.parse(validExpense).note).toBe('');
      expect(firstError(createTransactionSchema, { ...validExpense, type: 'income' })).toBeNull();
      expect(firstError(createTransactionSchema, validTransfer)).toBeNull();
      expect(firstError(createTransactionSchema, { ...validExpense, note: times('a', 200) })).toBeNull();
    });

    it('validates type, amount, walletId, date, note', () => {
      expect(firstError(createTransactionSchema, null)).toBe(INVALID);
      expect(firstError(createTransactionSchema, { ...validExpense, type: 'debt' })).toBe('Loại giao dịch không hợp lệ.');
      expect(firstError(createTransactionSchema, { ...validExpense, amount: 0 })).toBe('Số tiền phải lớn hơn 0.');
      expect(firstError(createTransactionSchema, { ...validExpense, walletId: 0 })).toBe('Vui lòng chọn ví.');
      expect(firstError(createTransactionSchema, { ...validExpense, date: '2026/04/01' })).toBe('Ngày không hợp lệ.');
      expect(firstError(createTransactionSchema, { ...validExpense, note: times('a', 201) })).toBe('Ghi chú tối đa 200 ký tự.');
    });

    it('enforces transfer vs income/expense cross-field rules', () => {
      expect(firstError(createTransactionSchema, { ...validExpense, categoryId: null })).toBe('Vui lòng chọn hạng mục.');
      expect(firstError(createTransactionSchema, { ...validExpense, toWalletId: 3 })).toBe(INVALID);
      expect(firstError(createTransactionSchema, { ...validTransfer, toWalletId: null })).toBe('Vui lòng chọn ví nhận.');
      expect(firstError(createTransactionSchema, { ...validTransfer, toWalletId: 1 })).toBe('Ví nhận phải khác ví chuyển.');
      expect(firstError(createTransactionSchema, { ...validTransfer, categoryId: 2 })).toBe(INVALID);
    });
  });

  describe('updateTransactionSchema', () => {
    it('accepts partial updates including nullable fields', () => {
      expect(firstError(updateTransactionSchema, {})).toBeNull();
      expect(firstError(updateTransactionSchema, { amount: 1000, toWalletId: null, categoryId: null, note: 'abc' })).toBeNull();
    });

    it('rejects invalid fields on update', () => {
      expect(firstError(updateTransactionSchema, { amount: -1 })).toBe('Số tiền phải lớn hơn 0.');
      expect(firstError(updateTransactionSchema, { date: 'bad' })).toBe('Ngày không hợp lệ.');
      expect(firstError(updateTransactionSchema, { note: times('a', 201) })).toBe('Ghi chú tối đa 200 ký tự.');
    });
  });
});
