import { describe, expect, it } from 'vitest';
import { send, sendJson } from '../../../core/tests/support/call-api';

describe('budgets routes', () => {
  it('R1: requires authentication on all endpoints', async () => {
    expect((await send('anon', 'GET', '/api/budgets')).status).toBe(401);
    expect((await sendJson('anon', 'PUT', '/api/budgets', { month: '2026-11', categoryId: 1, amount: 1000 })).status).toBe(401);
    expect((await sendJson('anon', 'POST', '/api/budgets/copy', { month: '2026-11' })).status).toBe(401);
    expect((await send('anon', 'DELETE', '/api/budgets/1')).status).toBe(401);
  });

  it('returns empty state for a month with no budgets or expenses', async () => {
    const res = await send('buserempty', 'GET', '/api/budgets?month=2025-01');
    expect(res.status).toBe(200);
    expect(res.body.month).toBe('2025-01');
    expect(res.body.items).toEqual([]);
    expect(res.body.unbudgeted).toEqual([]);
    expect(res.body.previousMonthHasBudgets).toBe(false);
    expect(res.body.totals).toEqual({ budget: 0, spent: 0, remaining: 0, dailyAllowance: null });
  });

  it('computes ok (<80%), near (80-100%), over (>100%) and excludes transfer/debt from spent', async () => {
    const wallet = (await send('buserstatus', 'GET', '/api/wallets')).body.items[0];
    const bank = (await sendJson('buserstatus', 'POST', '/api/wallets', { name: 'Bank', kind: 'bank' })).body;
    const cats = (await send('buserstatus', 'GET', '/api/categories')).body.items;
    const expCats = cats.filter((c: { kind: string }) => c.kind === 'expense');
    const cOk = expCats[0];
    const cNear = expCats[1];
    const cOver = expCats[2];

    await sendJson('buserstatus', 'PUT', '/api/budgets', { month: '2026-08', categoryId: cOk.id, amount: 1_000_000 });
    await sendJson('buserstatus', 'PUT', '/api/budgets', { month: '2026-08', categoryId: cNear.id, amount: 1_000_000 });
    await sendJson('buserstatus', 'PUT', '/api/budgets', { month: '2026-08', categoryId: cOver.id, amount: 1_000_000 });

    // ok: 500k (50%)
    await sendJson('buserstatus', 'POST', '/api/transactions', {
      type: 'expense', amount: 500_000, walletId: wallet.id, categoryId: cOk.id, date: '2026-08-05',
    });
    // near: 850k (85%)
    await sendJson('buserstatus', 'POST', '/api/transactions', {
      type: 'expense', amount: 850_000, walletId: wallet.id, categoryId: cNear.id, date: '2026-08-06',
    });
    // over: 1200k (120%)
    await sendJson('buserstatus', 'POST', '/api/transactions', {
      type: 'expense', amount: 1_200_000, walletId: wallet.id, categoryId: cOver.id, date: '2026-08-07',
    });
    // transfer & debt should not affect spent
    await sendJson('buserstatus', 'POST', '/api/transactions', {
      type: 'transfer', amount: 900_000, walletId: wallet.id, toWalletId: bank.id, date: '2026-08-08',
    });
    await sendJson('buserstatus', 'POST', '/api/debts', {
      kind: 'lend', counterparty: 'Bạn', principal: 700_000, startDate: '2026-08-09', walletId: wallet.id,
    });

    const view = await send('buserstatus', 'GET', '/api/budgets?month=2026-08');
    expect(view.status).toBe(200);
    // Sorted by rank: over -> near -> ok
    expect(view.body.items.map((x: { status: string }) => x.status)).toEqual(['over', 'near', 'ok']);
    expect(view.body.totals).toEqual({
      budget: 3_000_000,
      spent: 2_550_000,
      remaining: 450_000,
      dailyAllowance: null,
    });
  });

  it('upserts budget, copies from previous month, rejects archived/income category, and isolates users', async () => {
    const wallet = (await send('buser1', 'GET', '/api/wallets')).body.items[0];
    const cats = (await send('buser1', 'GET', '/api/categories')).body.items;
    const expCat1 = cats.find((c: { kind: string; name: string }) => c.kind === 'expense' && c.name === 'Ăn uống');
    const expCat2 = cats.find((c: { kind: string; name: string }) => c.kind === 'expense' && c.name === 'Đi lại');
    const incCat = cats.find((c: { kind: string }) => c.kind === 'income');

    const put1 = await sendJson('buser1', 'PUT', '/api/budgets', {
      month: '2026-11', categoryId: expCat1.id, amount: 1000000,
    });
    expect(put1.status).toBe(200);
    const put2 = await sendJson('buser1', 'PUT', '/api/budgets', {
      month: '2026-11', categoryId: expCat1.id, amount: 2000000,
    });
    expect(put2.status).toBe(200);
    expect(put2.body.amount).toBe(2000000);

    const badInc = await sendJson('buser1', 'PUT', '/api/budgets', {
      month: '2026-11', categoryId: incCat.id, amount: 500000,
    });
    expect(badInc.status).toBe(400);
    expect(badInc.body.error).toBe('Chỉ đặt ngân sách cho hạng mục chi.');

    await sendJson('buser1', 'POST', '/api/transactions', {
      type: 'expense', amount: 1600000, walletId: wallet.id, categoryId: expCat1.id, date: '2026-11-10',
    });
    await sendJson('buser1', 'POST', '/api/transactions', {
      type: 'expense', amount: 300000, walletId: wallet.id, categoryId: expCat2.id, date: '2026-11-12',
    });

    const view = await send('buser1', 'GET', '/api/budgets?month=2026-11');
    expect(view.status).toBe(200);
    expect(view.body.items).toHaveLength(1);
    expect(view.body.items[0].percent).toBe(80);
    expect(view.body.items[0].status).toBe('near');
    expect(view.body.unbudgeted).toHaveLength(1);
    expect(view.body.unbudgeted[0].category.id).toBe(expCat2.id);

    const copy1 = await sendJson('buser1', 'POST', '/api/budgets/copy', { month: '2026-12' });
    expect(copy1.status).toBe(200);
    expect(copy1.body.copied).toBe(1);

    const copy2 = await sendJson('buser1', 'POST', '/api/budgets/copy', { month: '2026-12' });
    expect(copy2.status).toBe(200);
    expect(copy2.body.copied).toBe(0);

    const copyEmpty = await sendJson('buser1', 'POST', '/api/budgets/copy', { month: '2026-10' });
    expect(copyEmpty.status).toBe(400);
    expect(copyEmpty.body.error).toBe('Tháng trước chưa có ngân sách.');

    // Cross-user delete -> 404
    const otherDel = await send('buser2', 'DELETE', `/api/budgets/${put2.body.id}`);
    expect(otherDel.status).toBe(404);

    const del = await send('buser1', 'DELETE', `/api/budgets/${put2.body.id}`);
    expect(del.status).toBe(200);

    const badUser = await sendJson('buser2', 'PUT', '/api/budgets', {
      month: '2026-11', categoryId: expCat1.id, amount: 1000000,
    });
    expect(badUser.status).toBe(400);
    expect(badUser.body.error).toBe('Vui lòng chọn hạng mục.');
  });
});
