import { describe, expect, it } from 'vitest';
import type { GoalRow } from '../goals.repo';
import { toGoalDto } from '../goals.service';

function makeGoalRow(overrides: Partial<GoalRow> = {}): GoalRow {
  return {
    id: 1,
    userId: 1,
    walletId: 10,
    name: 'Mua xe',
    nameKey: 'mua xe',
    color: 'w1',
    icon: 'bike',
    targetAmount: 10_000_000,
    saved: 2_500_000,
    targetDate: null,
    achievedAt: null,
    archived: 0,
    createdAt: '2026-01-01T00:00:00Z',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  };
}

describe('goals service toGoalDto', () => {
  it('computes active status, remaining, and percent', () => {
    const dto = toGoalDto(makeGoalRow(), '2026-04-01');
    expect(dto.status).toBe('active');
    expect(dto.remaining).toBe(7_500_000);
    expect(dto.percent).toBe(25);
    expect(dto.monthsLeft).toBeNull();
    expect(dto.monthlyNeeded).toBeNull();
    expect(dto.archived).toBe(false);
  });

  it('computes achieved status and clamps remaining to 0 when saved >= targetAmount', () => {
    const dto = toGoalDto(
      makeGoalRow({ saved: 12_000_000, targetDate: '2026-03-01', achievedAt: '2026-02-15' }),
      '2026-04-01',
    );
    expect(dto.status).toBe('achieved');
    expect(dto.remaining).toBe(0);
    expect(dto.percent).toBe(120);
    expect(dto.monthsLeft).toBeNull();
    expect(dto.monthlyNeeded).toBeNull();
  });

  it('computes overdue status when targetDate < today and not achieved', () => {
    const dto = toGoalDto(makeGoalRow({ targetDate: '2026-03-31' }), '2026-04-01');
    expect(dto.status).toBe('overdue');
    expect(dto.monthsLeft).toBeGreaterThanOrEqual(1);
    expect(dto.monthlyNeeded).toBeGreaterThan(0);
  });

  it('prioritizes archived status over achieved and overdue', () => {
    const dto = toGoalDto(
      makeGoalRow({ archived: 1, saved: 10_000_000, targetDate: '2026-01-01' }),
      '2026-04-01',
    );
    expect(dto.status).toBe('archived');
    expect(dto.archived).toBe(true);
    expect(dto.monthsLeft).toBeNull();
  });
});
