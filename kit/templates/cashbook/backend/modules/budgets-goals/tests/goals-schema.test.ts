import { describe, expect, it } from 'vitest';
import {
  GOAL_ICONS,
  createGoalSchema,
  goalMoneySchema,
  updateGoalSchema,
} from '../goals.schema';
import { INVALID, firstError, times } from '../../../core/tests/support/first-error';

describe('goals schemas', () => {
  const validGoal = {
    name: 'Mua xe',
    targetAmount: 30_000_000,
    color: 'w1',
    icon: 'bike',
  };

  describe('createGoalSchema', () => {
    it('accepts valid goal with all GOAL_ICONS and optional targetDate', () => {
      expect(createGoalSchema.parse({ ...validGoal, name: '  Mua xe  ' }).name).toBe('Mua xe');
      for (const icon of GOAL_ICONS) {
        expect(firstError(createGoalSchema, { ...validGoal, icon })).toBeNull();
      }
      expect(firstError(createGoalSchema, { ...validGoal, targetDate: '2027-01-01' })).toBeNull();
      expect(firstError(createGoalSchema, { ...validGoal, targetDate: null })).toBeNull();
      expect(firstError(createGoalSchema, { ...validGoal, name: times('ă', 50) })).toBeNull();
    });

    it('rejects invalid name, targetAmount, targetDate, color, icon', () => {
      expect(firstError(createGoalSchema, null)).toBe(INVALID);
      expect(firstError(createGoalSchema, { ...validGoal, name: '' })).toBe('Tên mục tiêu không được để trống.');
      expect(firstError(createGoalSchema, { ...validGoal, name: times('a', 51) })).toBe('Tên mục tiêu tối đa 50 ký tự.');
      expect(firstError(createGoalSchema, { ...validGoal, targetAmount: 0 })).toBe('Số tiền cần phải lớn hơn 0.');
      expect(firstError(createGoalSchema, { ...validGoal, targetDate: '2027/01/01' })).toBe('Ngày không hợp lệ.');
      expect(firstError(createGoalSchema, { ...validGoal, color: 'c1' })).toBe('Màu không hợp lệ.');
      expect(firstError(createGoalSchema, { ...validGoal, icon: 'rocket' })).toBe('Biểu tượng không hợp lệ.');
    });
  });

  describe('updateGoalSchema', () => {
    it('accepts partial updates and rejects invalid fields', () => {
      expect(firstError(updateGoalSchema, {})).toBeNull();
      expect(firstError(updateGoalSchema, { name: 'Mới', archived: true, targetDate: null })).toBeNull();
      expect(firstError(updateGoalSchema, { archived: 'yes' })).toBe(INVALID);
      expect(firstError(updateGoalSchema, { targetAmount: -5 })).toBe('Số tiền cần phải lớn hơn 0.');
    });
  });

  describe('goalMoneySchema', () => {
    it('accepts valid contribute/withdraw input with optional date and default note', () => {
      const parsed = goalMoneySchema.parse({ amount: 500_000, walletId: 1 });
      expect(parsed.note).toBe('');
      expect(firstError(goalMoneySchema, { amount: 500_000, walletId: 1, date: '2026-04-01', note: times('a', 200) })).toBeNull();
    });

    it('rejects invalid amount, walletId, date, note', () => {
      expect(firstError(goalMoneySchema, { amount: 0, walletId: 1 })).toBe('Số tiền phải lớn hơn 0.');
      expect(firstError(goalMoneySchema, { amount: 1000, walletId: 0 })).toBe('Vui lòng chọn ví.');
      expect(firstError(goalMoneySchema, { amount: 1000, walletId: 1, date: 'bad' })).toBe('Ngày không hợp lệ.');
      expect(firstError(goalMoneySchema, { amount: 1000, walletId: 1, note: times('a', 201) })).toBe('Ghi chú tối đa 200 ký tự.');
    });
  });
});
