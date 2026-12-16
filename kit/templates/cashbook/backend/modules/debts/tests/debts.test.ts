import { describe, expect, it } from 'vitest';
import { send, sendJson } from '../../../core/tests/support/call-api';

describe('debts routes', () => {
  it('R1: requires authentication on all endpoints', async () => {
    expect((await send('anon', 'GET', '/api/debts')).status).toBe(401);
    expect((await send('anon', 'GET', '/api/debts/1')).status).toBe(401);
    expect((await sendJson('anon', 'POST', '/api/debts', {})).status).toBe(401);
    expect((await sendJson('anon', 'PATCH', '/api/debts/1', {})).status).toBe(401);
    expect((await send('anon', 'DELETE', '/api/debts/1')).status).toBe(401);
    expect((await sendJson('anon', 'POST', '/api/debts/1/payments', {})).status).toBe(401);
    expect((await send('anon', 'DELETE', '/api/debts/1/payments/1')).status).toBe(401);
  });

  it('handles lend/borrow with/without wallet, payments, overdue, edit principal, delete payment/debt, and user isolation', async () => {
    const wCash = (await send('duser1', 'GET', '/api/wallets')).body.items[0];
    const wBank = (await sendJson('duser1', 'POST', '/api/wallets', { name: 'VCB', kind: 'bank', openingBalance: 10000000 })).body;

    const lend = await sendJson('duser1', 'POST', '/api/debts', {
      kind: 'lend',
      counterparty: 'Anh Tuấn',
      principal: 5000000,
      startDate: '2026-12-01',
      dueDate: '2026-12-30',
      walletId: wBank.id,
      note: 'Sửa xe',
    });
    expect(lend.status).toBe(201);
    expect(lend.body.remaining).toBe(5000000);

    const wBankAfterLend = (await send('duser1', 'GET', '/api/wallets')).body.items.find((w: { id: number }) => w.id === wBank.id);
    expect(wBankAfterLend.balance).toBe(5000000);

    const borrow = await sendJson('duser1', 'POST', '/api/debts', {
      kind: 'borrow',
      counterparty: 'Chị Lan',
      principal: 2000000,
      startDate: '2026-11-01',
      dueDate: '2026-11-10',
      walletId: null,
    });
    expect(borrow.status).toBe(201);
    expect(borrow.body.status).toBe('overdue');

    const pay1 = await sendJson('duser1', 'POST', `/api/debts/${lend.body.id}/payments`, {
      amount: 2000000,
      date: '2026-12-05',
      walletId: wCash.id,
    });
    expect(pay1.status).toBe(201);
    expect(pay1.body.paid).toBe(2000000);
    expect(pay1.body.remaining).toBe(3000000);
    expect(pay1.body.payments).toHaveLength(1);

    const overPay = await sendJson('duser1', 'POST', `/api/debts/${lend.body.id}/payments`, {
      amount: 3500000,
      date: '2026-12-06',
      walletId: wCash.id,
    });
    expect(overPay.status).toBe(400);
    expect(overPay.body.error).toContain('Số tiền trả vượt số còn nợ');

    const badPrincipal = await sendJson('duser1', 'PATCH', `/api/debts/${lend.body.id}`, {
      principal: 1500000,
    });
    expect(badPrincipal.status).toBe(400);
    expect(badPrincipal.body.error).toBe('Số gốc không được nhỏ hơn số đã trả.');

    const pay2 = await sendJson('duser1', 'POST', `/api/debts/${lend.body.id}/payments`, {
      amount: 3000000,
      date: '2026-12-07',
      walletId: wCash.id,
    });
    expect(pay2.status).toBe(201);
    expect(pay2.body.status).toBe('settled');

    const afterSettled = await sendJson('duser1', 'POST', `/api/debts/${lend.body.id}/payments`, {
      amount: 1000,
      date: '2026-12-08',
      walletId: wCash.id,
    });
    expect(afterSettled.status).toBe(400);
    expect(afterSettled.body.error).toBe('Khoản nợ đã trả xong.');

    const txId = pay2.body.payments[0].id;
    const badTxDel = await send('duser1', 'DELETE', `/api/transactions/${txId}`);
    expect(badTxDel.status).toBe(400);

    const delPay = await send('duser1', 'DELETE', `/api/debts/${lend.body.id}/payments/${txId}`);
    expect(delPay.status).toBe(200);
    expect(delPay.body.status).toBe('open');

    const delDebt = await send('duser1', 'DELETE', `/api/debts/${lend.body.id}`);
    expect(delDebt.status).toBe(200);
    const wBankFinal = (await send('duser1', 'GET', '/api/wallets')).body.items.find((w: { id: number }) => w.id === wBank.id);
    expect(wBankFinal.balance).toBe(10000000);

    // Cross-user isolation across GET, PATCH, DELETE, payments
    expect((await send('duser2', 'GET', `/api/debts/${borrow.body.id}`)).status).toBe(404);
    expect((await sendJson('duser2', 'PATCH', `/api/debts/${borrow.body.id}`, { counterparty: 'Hack' })).status).toBe(404);
    expect((await send('duser2', 'DELETE', `/api/debts/${borrow.body.id}`)).status).toBe(404);
    const w2 = (await send('duser2', 'GET', '/api/wallets')).body.items[0];
    expect((await sendJson('duser2', 'POST', `/api/debts/${borrow.body.id}/payments`, {
      amount: 1000, date: '2026-12-01', walletId: w2.id,
    })).status).toBe(404);
  });

  it('filters by kind and status, and updates opening wallet tx amount when principal changes', async () => {
    const wBank = (await sendJson('duserfilter', 'POST', '/api/wallets', { name: 'Bank', kind: 'bank', openingBalance: 10_000_000 })).body;
    const d1 = (await sendJson('duserfilter', 'POST', '/api/debts', {
      kind: 'lend', counterparty: 'A', principal: 1_000_000, startDate: '2026-01-01', dueDate: '2026-01-10', walletId: wBank.id,
    })).body; // overdue
    const d2 = (await sendJson('duserfilter', 'POST', '/api/debts', {
      kind: 'borrow', counterparty: 'B', principal: 500_000, startDate: '2026-01-01', dueDate: '2029-01-01', walletId: null,
    })).body; // open
    await sendJson('duserfilter', 'POST', `/api/debts/${d2.id}/payments`, {
      amount: 500_000, date: '2026-02-01', walletId: wBank.id,
    }); // settled

    // Update principal on d1 (lend with openingWallet) from 1M -> 2M: wBank balance drops by another 1M
    const patched = await sendJson('duserfilter', 'PATCH', `/api/debts/${d1.id}`, { principal: 2_000_000 });
    expect(patched.status).toBe(200);
    expect(patched.body.principal).toBe(2_000_000);
    const wAfter = (await send('duserfilter', 'GET', '/api/wallets')).body.items.find((w: { id: number }) => w.id === wBank.id);
    // 10M - 2M (lend) - 500k (borrow repayment) = 7.5M
    expect(wAfter.balance).toBe(7_500_000);

    expect((await send('duserfilter', 'GET', '/api/debts?kind=lend&status=open')).body.items).toHaveLength(1);
    expect((await send('duserfilter', 'GET', '/api/debts?status=overdue')).body.items).toHaveLength(1);
    expect((await send('duserfilter', 'GET', '/api/debts?kind=borrow&status=settled')).body.items).toHaveLength(1);
    expect((await send('duserfilter', 'GET', '/api/debts?status=all')).body.items).toHaveLength(2);
  });

  it('blocks archived and goal wallets on create and payment', async () => {
    const wArch = (await sendJson('duserblock', 'POST', '/api/wallets', { name: 'Ẩn', kind: 'other' })).body;
    await sendJson('duserblock', 'PATCH', `/api/wallets/${wArch.id}`, { archived: true });
    const goal = (await sendJson('duserblock', 'POST', '/api/goals', {
      name: 'Quỹ', targetAmount: 1000000, color: 'w2', icon: 'bike',
    })).body;

    const r1 = await sendJson('duserblock', 'POST', '/api/debts', {
      kind: 'lend', counterparty: 'X', principal: 10000, startDate: '2026-04-01', walletId: wArch.id,
    });
    expect(r1.status).toBe(400);
    expect(r1.body.error).toBe('Ví này đã ẩn.');

    const r2 = await sendJson('duserblock', 'POST', '/api/debts', {
      kind: 'lend', counterparty: 'X', principal: 10000, startDate: '2026-04-01', walletId: goal.walletId,
    });
    expect(r2.status).toBe(400);
    expect(r2.body.error).toBe('Ví mục tiêu chỉ dùng để chuyển tiền.');

    const debt = (await sendJson('duserblock', 'POST', '/api/debts', {
      kind: 'lend', counterparty: 'Y', principal: 50000, startDate: '2026-04-01',
    })).body;

    const p1 = await sendJson('duserblock', 'POST', `/api/debts/${debt.id}/payments`, {
      amount: 10000, date: '2026-04-02', walletId: wArch.id,
    });
    expect(p1.status).toBe(400);
    expect(p1.body.error).toBe('Ví này đã ẩn.');

    const p2 = await sendJson('duserblock', 'POST', `/api/debts/${debt.id}/payments`, {
      amount: 10000, date: '2026-04-02', walletId: goal.walletId,
    });
    expect(p2.status).toBe(400);
    expect(p2.body.error).toBe('Ví mục tiêu chỉ dùng để chuyển tiền.');
  });

  it('enforces 500 debt limit per user', async () => {
    for (let i = 1; i <= 500; i++) {
      const res = await sendJson('duserlimit', 'POST', '/api/debts', {
        kind: 'lend', counterparty: `Người ${i}`, principal: 10000, startDate: '2026-04-01',
      });
      expect(res.status).toBe(201);
    }
    const over = await sendJson('duserlimit', 'POST', '/api/debts', {
      kind: 'lend', counterparty: 'Người 501', principal: 10000, startDate: '2026-04-01',
    });
    expect(over.status).toBe(400);
    expect(over.body.error).toBe('Bạn đã có tối đa 500 khoản nợ.');
  });
});
