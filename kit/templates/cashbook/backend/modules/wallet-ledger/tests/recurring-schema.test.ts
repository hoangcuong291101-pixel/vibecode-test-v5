import { describe, expect, it } from 'vitest';
import {
  RECURRENCE_FREQUENCIES,
  createRecurringSchema,
  updateRecurringSchema,
} from '../recurring.schema';
import { INVALID, firstError, times } from '../../../core/tests/support/first-error';

describe('recurring schemas', () => {
  const validExpense = {
    type: 'expense',
    amount: 200_000,
    walletId: 1,
    categoryId: 2,
    frequency: 'monthly',
    startDate: '2026-04-01',
  };

  const validTransfer = {
    type: 'transfer',
    amount: 500_000,
    walletId: 1,
    toWalletId: 2,
    frequency: 'weekly',
    startDate: '2026-04-01',
  };

  describe('createRecurringSchema', () => {
    it('accepts valid income, expense, and transfer across all frequencies', () => {
      for (const frequency of RECURRENCE_FREQUENCIES) {
        expect(firstError(createRecurringSchema, { ...validExpense, frequency })).toBeNull();
      }
      expect(createRecurringSchema.parse(validExpense).note).toBe('');
      expect(firstError(createRecurringSchema, { ...validTransfer, endDate: '2026-04-01' })).toBeNull();
      expect(firstError(createRecurringSchema, { ...validExpense, endDate: null })).toBeNull();
    });

    it('rejects invalid dates, frequency, note, endDate < startDate, and transfer/category cross-field rules', () => {
      expect(firstError(createRecurringSchema, null)).toBe(INVALID);
      expect(firstError(createRecurringSchema, { ...validExpense, frequency: 'yearly' })).toBe('Tần suất lặp không hợp lệ.');
      expect(firstError(createRecurringSchema, { ...validExpense, startDate: '2026/04/01' })).toBe('Ngày bắt đầu không hợp lệ.');
      expect(firstError(createRecurringSchema, { ...validExpense, endDate: '2026/05/01' })).toBe('Ngày kết thúc không hợp lệ.');
      expect(firstError(createRecurringSchema, { ...validExpense, endDate: '2026-03-31' })).toBe('Ngày kết thúc phải sau ngày bắt đầu.');
      expect(firstError(createRecurringSchema, { ...validExpense, note: times('a', 201) })).toBe('Ghi chú tối đa 200 ký tự.');
      expect(firstError(createRecurringSchema, { ...validExpense, categoryId: null })).toBe('Vui lòng chọn hạng mục.');
      expect(firstError(createRecurringSchema, { ...validExpense, toWalletId: 2 })).toBe(INVALID);
      expect(firstError(createRecurringSchema, { ...validTransfer, toWalletId: null })).toBe('Vui lòng chọn ví nhận.');
      expect(firstError(createRecurringSchema, { ...validTransfer, toWalletId: 1 })).toBe('Ví nhận phải khác ví chuyển.');
      expect(firstError(createRecurringSchema, { ...validTransfer, categoryId: 2 })).toBe(INVALID);
    });
  });

  describe('updateRecurringSchema', () => {
    it('accepts partial updates including paused and rejects invalid fields', () => {
      expect(firstError(updateRecurringSchema, {})).toBeNull();
      expect(firstError(updateRecurringSchema, { paused: true, frequency: 'daily', endDate: null })).toBeNull();
      expect(firstError(updateRecurringSchema, { paused: 'true' })).toBe(INVALID);
      expect(firstError(updateRecurringSchema, { frequency: 'hourly' })).toBe('Tần suất lặp không hợp lệ.');
    });
  });
});
