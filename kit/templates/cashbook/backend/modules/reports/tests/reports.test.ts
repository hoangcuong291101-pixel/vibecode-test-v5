import { describe, expect, it } from 'vitest';
import { send, sendJson } from '../../../core/tests/support/call-api';

describe('reports routes', () => {
  it('R1: requires authentication on overview and summary', async () => {
    expect((await send('anon', 'GET', '/api/reports/overview')).status).toBe(401);
    expect((await send('anon', 'GET', '/api/reports/summary')).status).toBe(401);
  });

  it('returns empty overview when user has no transactions, goals, budgets, or debts', async () => {
    const ov = await send('repempty', 'GET', '/api/reports/overview');
    expect(ov.status).toBe(200);
    expect(ov.body.hasData).toBe(false);
    expect(ov.body.recent).toEqual([]);
    expect(ov.body.upcoming).toEqual([]);
    expect(ov.body.goals).toEqual([]);
    expect(ov.body.budgets).toEqual([]);
    expect(ov.body.debtsDue).toEqual([]);
  });

  it('computes overview (upcomingRecurring, goals, budgets, recent, dueDebts) and summary (range, kind=income, daily, previous)', async () => {
    const wCash = (await send('rep1', 'GET', '/api/wallets')).body.items[0];
    const wBank = (await sendJson('rep1', 'POST', '/api/wallets', { name: 'VCB', kind: 'bank', openingBalance: 1000000 })).body;
    const cats = (await send('rep1', 'GET', '/api/categories')).body.items;
    const expCat = cats.find((c: { kind: string }) => c.kind === 'expense');
    const incCat = cats.find((c: { kind: string }) => c.kind === 'income');

    const month = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date()).slice(0, 7);
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
    const dTomorrow = new Date(`${today}T00:00:00Z`);
    dTomorrow.setUTCDate(dTomorrow.getUTCDate() + 1);
    const tomorrow = dTomorrow.toISOString().slice(0, 10);

    await sendJson('rep1', 'POST', '/api/transactions', {
      type: 'income', amount: 5000000, walletId: wBank.id, categoryId: incCat.id, date: today, note: 'Lương',
    });
    await sendJson('rep1', 'POST', '/api/transactions', {
      type: 'expense', amount: 1200000, walletId: wCash.id, categoryId: expCat.id, date: today, note: 'Ăn uống',
    });
    // Transfer, debt, goal contribution should not count as income/expense
    await sendJson('rep1', 'POST', '/api/transactions', {
      type: 'transfer', amount: 500000, walletId: wBank.id, toWalletId: wCash.id, date: today,
    });
    await sendJson('rep1', 'POST', '/api/debts', {
      kind: 'lend', counterparty: 'Bạn', principal: 300000, startDate: today, dueDate: tomorrow, walletId: wCash.id,
    });
    await sendJson('rep1', 'PUT', '/api/budgets', {
      month, categoryId: expCat.id, amount: 2000000,
    });
    await sendJson('rep1', 'POST', '/api/goals', {
      name: 'Quỹ du lịch', targetAmount: 5000000, color: 'w2', icon: 'plane',
    });
    await sendJson('rep1', 'POST', '/api/recurring', {
      type: 'expense', amount: 50000, walletId: wCash.id, categoryId: expCat.id, frequency: 'monthly', startDate: tomorrow,
    });

    const ov = await send('rep1', 'GET', '/api/reports/overview');
    expect(ov.status).toBe(200);
    expect(ov.body.hasData).toBe(true);
    expect(ov.body.kpis.income.value).toBe(5000000);
    expect(ov.body.kpis.expense.value).toBe(1200000);
    expect(ov.body.series).toHaveLength(6);
    expect(ov.body.recent.length).toBeGreaterThanOrEqual(3);
    expect(ov.body.budgets).toHaveLength(1);
    expect(ov.body.goals).toHaveLength(1);
    expect(ov.body.debtsDue).toHaveLength(1);
    expect(ov.body.upcoming).toHaveLength(1);

    const sum = await send('rep1', 'GET', `/api/reports/summary?month=${month}&kind=expense`);
    expect(sum.status).toBe(200);
    expect(sum.body.kpis.income.value).toBe(5000000);
    expect(sum.body.kpis.expense.value).toBe(1200000);
    expect(sum.body.kpis.net.value).toBe(3800000);
    expect(sum.body.kpis.income.previous).toBe(0);
    expect(sum.body.breakdown).toHaveLength(1);
    expect(sum.body.top).toHaveLength(1);
    expect(sum.body.daily.length).toBeGreaterThanOrEqual(28);

    // Summary with date range & kind=income
    const sumInc = await send('rep1', 'GET', `/api/reports/summary?from=${today}&to=${today}&kind=income`);
    expect(sumInc.status).toBe(200);
    expect(sumInc.body.breakdown).toHaveLength(1);
    expect(sumInc.body.breakdown[0].amount).toBe(5000000);
    expect(sumInc.body.daily).toHaveLength(1);

    const badRange = await send('rep1', 'GET', '/api/reports/summary?from=2026-12-10&to=2026-12-01');
    expect(badRange.status).toBe(400);

    const badKind = await send('rep1', 'GET', '/api/reports/summary?kind=transfer');
    expect(badKind.status).toBe(400);
    expect(badKind.body.error).toBe('Loại báo cáo không hợp lệ.');
  });
});
