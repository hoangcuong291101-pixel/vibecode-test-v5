import { describe, expect, it } from 'vitest';
import { canEditDeal, canManagePipeline, formatVnd, moveDealOptimistic, parseVndShortcut } from '../deals-ui';

describe('deals frontend helpers', () => {
  it('U1: computes optimistic kanban move and formats VND', () => {
    const columns = [
      { id: 1, name: 'Mới', kind: 'open' as const, position: 0, count: 1, totalValue: 1000000, deals: [{ id: 10, title: 'A', value: 1000000, stageId: 1, position: 0 }] },
      { id: 2, name: 'Báo giá', kind: 'open' as const, position: 1, count: 0, totalValue: 0, deals: [] },
    ];
    const moved = moveDealOptimistic(columns, 10, 2, 0);
    expect(moved[0].count).toBe(0);
    expect(moved[0].totalValue).toBe(0);
    expect(moved[1].count).toBe(1);
    expect(moved[1].totalValue).toBe(1000000);
    expect(formatVnd(15000000)).toContain('15.000.000');
  });

  it('U2: parses VND shortcut inputs like 15tr, 500k, 1.2ty and checks edit permission', () => {
    expect(parseVndShortcut('15tr')).toBe(15000000);
    expect(parseVndShortcut('500k')).toBe(500000);
    expect(parseVndShortcut('1.2tỷ')).toBe(1200000000);
    expect(parseVndShortcut('2500000')).toBe(2500000);
    expect(parseVndShortcut('abc')).toBeNull();

    expect(canEditDeal('member', 1, 1)).toBe(true);
    expect(canEditDeal('member', 1, 2)).toBe(false);
    expect(canEditDeal('manager', 1, 2)).toBe(true);
  });

  it('U3: allows pipeline management only for owner and manager', () => {
    expect(canManagePipeline('owner')).toBe(true);
    expect(canManagePipeline('manager')).toBe(true);
    expect(canManagePipeline('member')).toBe(false);
  });
});
