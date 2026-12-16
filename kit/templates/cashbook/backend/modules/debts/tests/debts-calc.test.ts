import { describe, expect, it } from 'vitest';
import type { DebtRow } from '../debts.repo';
import { sortDebts, toDebtDto } from '../debts.service';

function makeDebtRow(overrides: Partial<DebtRow> = {}): DebtRow {
  return {
    id: 1,
    userId: 1,
    kind: 'lend',
    counterparty: 'Minh',
    counterpartyKey: 'minh',
    principal: 1_000_000,
    paid: 400_000,
    startDate: '2026-03-01',
    dueDate: '2026-04-10',
    note: '',
    openingWalletId: null,
    openingWalletName: null,
    createdAt: '2026-03-01T00:00:00Z',
    updatedAt: '2026-03-01T00:00:00Z',
    ...overrides,
  };
}

describe('debts service toDebtDto & sortDebts', () => {
  it('computes open status, remaining, daysToDue, and openingWallet', () => {
    const dto = toDebtDto(
      makeDebtRow({ openingWalletId: 5, openingWalletName: 'Tiền mặt' }),
      '2026-04-01',
    );
    expect(dto.status).toBe('open');
    expect(dto.remaining).toBe(600_000);
    expect(dto.daysToDue).toBe(9);
    expect(dto.openingWallet).toEqual({ id: 5, name: 'Tiền mặt' });
  });

  it('computes overdue status when dueDate < today and remaining > 0', () => {
    const dto = toDebtDto(makeDebtRow({ dueDate: '2026-03-31' }), '2026-04-01');
    expect(dto.status).toBe('overdue');
    expect(dto.daysToDue).toBe(-1);
  });

  it('computes settled status when paid >= principal and clamps remaining to 0', () => {
    const dto = toDebtDto(
      makeDebtRow({ paid: 1_200_000, dueDate: '2026-03-01' }),
      '2026-04-01',
    );
    expect(dto.status).toBe('settled');
    expect(dto.remaining).toBe(0);
  });

  it('handles null dueDate with daysToDue = null', () => {
    const dto = toDebtDto(makeDebtRow({ dueDate: null }), '2026-04-01');
    expect(dto.status).toBe('open');
    expect(dto.daysToDue).toBeNull();
  });

  it('sortDebts puts open/overdue with earliest dueDate first, then no-dueDate by id, then settled by updatedAt desc', () => {
    const settledOld = toDebtDto(makeDebtRow({ id: 1, paid: 1_000_000, updatedAt: '2026-03-01T00:00:00Z' }), '2026-04-01');
    const settledNew = toDebtDto(makeDebtRow({ id: 2, paid: 1_000_000, updatedAt: '2026-04-01T00:00:00Z' }), '2026-04-01');
    const openNoDue2 = toDebtDto(makeDebtRow({ id: 4, dueDate: null }), '2026-04-01');
    const openNoDue1 = toDebtDto(makeDebtRow({ id: 3, dueDate: null }), '2026-04-01');
    const openLater = toDebtDto(makeDebtRow({ id: 5, dueDate: '2026-04-20' }), '2026-04-01');
    const overdue = toDebtDto(makeDebtRow({ id: 6, dueDate: '2026-03-20' }), '2026-04-01');

    const sorted = sortDebts([settledOld, openNoDue2, openLater, settledNew, openNoDue1, overdue]);
    expect(sorted.map((d) => d.id)).toEqual([6, 5, 3, 4, 2, 1]);
  });
});
