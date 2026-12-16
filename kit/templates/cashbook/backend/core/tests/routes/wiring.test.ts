import { describe, expect, it } from 'vitest';
import { send, sendJson } from '../support/call-api';

describe('cashbook cross-module wiring', () => {
  it('updates budget spent when creating/deleting an expense transaction', async () => {
    const wCash = (await send('wire1', 'GET', '/api/wallets')).body.items[0];
    const cats = (await send('wire1', 'GET', '/api/categories')).body.items;
    const expCat = cats.find((c: { kind: string }) => c.kind === 'expense');

    const now = new Date();
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now);
    const month = today.slice(0, 7);

    await sendJson('wire1', 'PUT', '/api/budgets', {
      month,
      categoryId: expCat.id,
      amount: 1000000,
    });

    const txRes = await sendJson('wire1', 'POST', '/api/transactions', {
      type: 'expense',
      amount: 250000,
      walletId: wCash.id,
      categoryId: expCat.id,
      date: today,
      note: 'Chi tiêu test wiring',
    });
    expect(txRes.status).toBe(201);

    const bAfterCreate = await send('wire1', 'GET', `/api/budgets?month=${month}`);
    expect(bAfterCreate.status).toBe(200);
    expect(bAfterCreate.body.items[0].spent).toBe(250000);
    expect(bAfterCreate.body.items[0].remaining).toBe(750000);

    const delRes = await send('wire1', 'DELETE', `/api/transactions/${txRes.body.id}`);
    expect(delRes.status).toBe(200);

    const bAfterDelete = await send('wire1', 'GET', `/api/budgets?month=${month}`);
    expect(bAfterDelete.body.items[0].spent).toBe(0);
  });

  it('syncs wallet balance when creating a debt, paying it, and contributing to a goal', async () => {
    const wCash = (await send('wire2', 'GET', '/api/wallets')).body.items[0];
    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());

    // Lend 500k from Cash wallet
    const debtRes = await sendJson('wire2', 'POST', '/api/debts', {
      kind: 'lend',
      counterparty: 'Bạn A',
      principal: 500000,
      startDate: today,
      walletId: wCash.id,
    });
    expect(debtRes.status).toBe(201);

    let wallets = (await send('wire2', 'GET', '/api/wallets')).body.items;
    expect(wallets.find((w: { id: number }) => w.id === wCash.id).balance).toBe(-500000);

    // Repay 200k into Cash wallet
    const payRes = await sendJson('wire2', 'POST', `/api/debts/${debtRes.body.id}/payments`, {
      amount: 200000,
      date: today,
      walletId: wCash.id,
    });
    expect(payRes.status).toBe(201);
    expect(payRes.body.remaining).toBe(300000);

    wallets = (await send('wire2', 'GET', '/api/wallets')).body.items;
    expect(wallets.find((w: { id: number }) => w.id === wCash.id).balance).toBe(-300000);

    // Create goal and contribute 100k from Cash wallet
    const goalRes = await sendJson('wire2', 'POST', '/api/goals', {
      name: 'Quỹ dự phòng',
      targetAmount: 1000000,
      color: 'w2',
      icon: 'piggy-bank',
    });
    expect(goalRes.status).toBe(201);

    const contribRes = await sendJson('wire2', 'POST', `/api/goals/${goalRes.body.id}/contribute`, {
      amount: 100000,
      walletId: wCash.id,
      date: today,
    });
    expect(contribRes.status).toBe(201);
    expect(contribRes.body.goal.saved).toBe(100000);

    const wSummary = (await send('wire2', 'GET', '/api/wallets')).body;
    expect(wSummary.items.find((w: { id: number }) => w.id === wCash.id).balance).toBe(-400000);
    expect(wSummary.goalsBalance).toBe(100000);
  });
});
