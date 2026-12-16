import { describe, expect, it } from 'vitest';
import { copyBudgetSchema, upsertBudgetSchema } from '../budgets.schema';
import { INVALID, firstError } from '../../../core/tests/support/first-error';

describe('budgets schemas', () => {
  describe('upsertBudgetSchema', () => {
    it('accepts valid month, categoryId, and positive amount', () => {
      expect(firstError(upsertBudgetSchema, { month: '2026-04', categoryId: 1, amount: 1_000_000 })).toBeNull();
      expect(firstError(upsertBudgetSchema, { month: '2000-01', categoryId: 1, amount: 1 })).toBeNull();
      expect(firstError(upsertBudgetSchema, { month: '2099-12', categoryId: 1, amount: 1 })).toBeNull();
    });

    it('rejects invalid month boundaries, categoryId, amount, non-object', () => {
      expect(firstError(upsertBudgetSchema, null)).toBe(INVALID);
      for (const badMonth of ['2026-4', '2026-00', '2026-13', '1999-12', '2100-01', '2026-04-01', 'abc']) {
        expect(firstError(upsertBudgetSchema, { month: badMonth, categoryId: 1, amount: 1000 })).toBe('Tháng không hợp lệ.');
      }
      expect(firstError(upsertBudgetSchema, { month: '2026-04', categoryId: 0, amount: 1000 })).toBe('Vui lòng chọn hạng mục.');
      expect(firstError(upsertBudgetSchema, { month: '2026-04', categoryId: 1.5, amount: 1000 })).toBe('Vui lòng chọn hạng mục.');
      expect(firstError(upsertBudgetSchema, { month: '2026-04', categoryId: 1, amount: 0 })).toBe('Số tiền phải lớn hơn 0.');
    });
  });

  describe('copyBudgetSchema', () => {
    it('accepts valid month and rejects invalid month', () => {
      expect(firstError(copyBudgetSchema, { month: '2026-05' })).toBeNull();
      expect(firstError(copyBudgetSchema, { month: '2026-13' })).toBe('Tháng không hợp lệ.');
      expect(firstError(copyBudgetSchema, null)).toBe(INVALID);
    });
  });
});
