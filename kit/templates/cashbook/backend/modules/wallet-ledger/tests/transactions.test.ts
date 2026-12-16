import { describe, expect, it } from 'vitest';
import { callApi } from '../../../core/tests/support/auth-helpers';
import { send, sendJson } from '../../../core/tests/support/call-api';

describe('transactions routes', () => {
  it('R3: requires authentication on all endpoints', async () => {
    expect((await send('anon', 'GET', '/api/transactions')).status).toBe(401);
    expect((await send('anon', 'GET', '/api/transactions/export')).status).toBe(401);
    expect((await send('anon', 'GET', '/api/transactions/1')).status).toBe(401);
    expect((await sendJson('anon', 'POST', '/api/transactions', {})).status).toBe(401);
    expect((await sendJson('anon', 'PATCH', '/api/transactions/1', {})).status).toBe(401);
    expect((await send('anon', 'DELETE', '/api/transactions/1')).status).toBe(401);
  });

  it('updates wallet balances, totals exclude transfers, and rejects invalid links', async () => {
    const walletsRes = await send('tuser1', 'GET', '/api/wallets');
    const cash = walletsRes.body.items[0];
    const bankRes = await sendJson('tuser1', 'POST', '/api/wallets', { name: 'VCB', kind: 'bank', openingBalance: 1000000 });
    const bank = bankRes.body;

    const catsRes = await send('tuser1', 'GET', '/api/categories');
    const expCat = catsRes.body.items.find((c: { kind: string }) => c.kind === 'expense');
    const incCat = catsRes.body.items.find((c: { kind: string }) => c.kind === 'income');

    const t1 = await sendJson('tuser1', 'POST', '/api/transactions', {
      type: 'income', amount: 500000, walletId: cash.id, categoryId: incCat.id, date: '2026-12-05', note: 'Lương thưởng',
    });
    expect(t1.status).toBe(201);

    const t2 = await sendJson('tuser1', 'POST', '/api/transactions', {
      type: 'expense', amount: 45000, walletId: cash.id, categoryId: expCat.id, date: '2026-12-08', note: 'Phở bò',
    });
    expect(t2.status).toBe(201);

    const t3 = await sendJson('tuser1', 'POST', '/api/transactions', {
      type: 'transfer', amount: 200000, walletId: bank.id, toWalletId: cash.id, date: '2026-12-09', note: 'Rút tiền',
    });
    expect(t3.status).toBe(201);

    const afterWallets = await send('tuser1', 'GET', '/api/wallets');
    const cAfter = afterWallets.body.items.find((w: { id: number }) => w.id === cash.id);
    const bAfter = afterWallets.body.items.find((w: { id: number }) => w.id === bank.id);
    expect(cAfter.balance).toBe(655000);
    expect(bAfter.balance).toBe(800000);

    const list = await send('tuser1', 'GET', '/api/transactions?month=2026-12');
    expect(list.status).toBe(200);
    expect(list.body.totals).toEqual({ income: 500000, expense: 45000, net: 455000 });

    const search = await send('tuser1', 'GET', '/api/transactions?month=2026-12&q=pho');
    expect(search.body.items).toHaveLength(1);
    expect(search.body.items[0].note).toBe('Phở bò');

    const badCat = await sendJson('tuser1', 'POST', '/api/transactions', {
      type: 'expense', amount: 10000, walletId: cash.id, categoryId: incCat.id, date: '2026-12-08',
    });
    expect(badCat.status).toBe(400);
    expect(badCat.body.error).toBe('Hạng mục không khớp loại giao dịch.');

    const delW = await send('tuser1', 'DELETE', `/api/wallets/${cash.id}`);
    expect(delW.status).toBe(400);
    expect(delW.body.error).toBe('Ví đang có giao dịch, hãy ẩn ví thay vì xoá.');

    const delC = await send('tuser1', 'DELETE', `/api/categories/${expCat.id}`);
    expect(delC.status).toBe(400);
    expect(delC.body.error).toBe('Hạng mục đang được dùng, hãy ẩn thay vì xoá.');

    await sendJson('tuser1', 'POST', '/api/transactions', {
      type: 'expense', amount: 10000, walletId: cash.id, categoryId: expCat.id, date: '2026-12-10', note: '=SUM(A1)',
    });
    const rawCsv = await callApi('/api/transactions/export?month=2026-12', { method: 'GET' }, 'tuser1');
    expect(rawCsv.status).toBe(200);
    expect(rawCsv.headers.get('content-type')).toContain('text/csv');
    const bytes = new Uint8Array(await rawCsv.arrayBuffer());
    expect(Array.from(bytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);
    const csvText = new TextDecoder().decode(bytes);
    expect(csvText).toContain("'=SUM(A1)");
  });

  it('supports GET /:id, PATCH /:id (type/wallet change), and DELETE /:id (restores balance)', async () => {
    const wCash = (await send('tusercrud', 'GET', '/api/wallets')).body.items[0];
    const wBank = (await sendJson('tusercrud', 'POST', '/api/wallets', { name: 'Bank', kind: 'bank', openingBalance: 500000 })).body;
    const cats = (await send('tusercrud', 'GET', '/api/categories')).body.items;
    const expCat = cats.find((c: { kind: string }) => c.kind === 'expense');
    const incCat = cats.find((c: { kind: string }) => c.kind === 'income');

    const created = (await sendJson('tusercrud', 'POST', '/api/transactions', {
      type: 'expense', amount: 100000, walletId: wCash.id, categoryId: expCat.id, date: '2026-04-01', note: 'Gốc',
    })).body;

    const getOne = await send('tusercrud', 'GET', `/api/transactions/${created.id}`);
    expect(getOne.status).toBe(200);
    expect(getOne.body.note).toBe('Gốc');

    expect((await send('tusercrud', 'GET', '/api/transactions/0')).status).toBe(404);
    expect((await send('tusercrud', 'GET', '/api/transactions/999999')).status).toBe(404);

    // Change type from expense -> income, wallet -> wBank, category -> incCat
    const patched = await sendJson('tusercrud', 'PATCH', `/api/transactions/${created.id}`, {
      type: 'income',
      amount: 250000,
      walletId: wBank.id,
      categoryId: incCat.id,
      note: 'Đã đổi',
    });
    expect(patched.status).toBe(200);
    expect(patched.body.type).toBe('income');
    expect(patched.body.amount).toBe(250000);
    expect(patched.body.wallet.id).toBe(wBank.id);

    const walletsAfterPatch = (await send('tusercrud', 'GET', '/api/wallets')).body.items;
    expect(walletsAfterPatch.find((w: { id: number }) => w.id === wCash.id).balance).toBe(0);
    expect(walletsAfterPatch.find((w: { id: number }) => w.id === wBank.id).balance).toBe(750000);

    // Delete restores wBank to 500000
    const del = await send('tusercrud', 'DELETE', `/api/transactions/${created.id}`);
    expect(del.status).toBe(200);
    const walletsAfterDel = (await send('tusercrud', 'GET', '/api/wallets')).body.items;
    expect(walletsAfterDel.find((w: { id: number }) => w.id === wBank.id).balance).toBe(500000);
  });

  it('blocks editing/deleting debt transactions and enforces validation rules', async () => {
    const wCash = (await send('tuserval', 'GET', '/api/wallets')).body.items[0];
    const wArch = (await sendJson('tuserval', 'POST', '/api/wallets', { name: 'Ví ẩn', kind: 'other' })).body;
    await sendJson('tuserval', 'PATCH', `/api/wallets/${wArch.id}`, { archived: true });

    const cats = (await send('tuserval', 'GET', '/api/categories')).body.items;
    const expCat = cats.find((c: { kind: string }) => c.kind === 'expense');
    const cArch = (await sendJson('tuserval', 'POST', '/api/categories', {
      kind: 'expense', name: 'Mục ẩn', color: 'c1', icon: 'package',
    })).body;
    await sendJson('tuserval', 'PATCH', `/api/categories/${cArch.id}`, { archived: true });

    const goal = (await sendJson('tuserval', 'POST', '/api/goals', {
      name: 'Quỹ', targetAmount: 1000000, color: 'w2', icon: 'bike',
    })).body;

    // Block goal wallet for income/expense
    const goalExp = await sendJson('tuserval', 'POST', '/api/transactions', {
      type: 'expense', amount: 10000, walletId: goal.walletId, categoryId: expCat.id, date: '2026-04-01',
    });
    expect(goalExp.status).toBe(400);
    expect(goalExp.body.error).toBe('Ví mục tiêu chỉ dùng để chuyển tiền.');

    // Block archived wallet & archived category on create
    const archWRes = await sendJson('tuserval', 'POST', '/api/transactions', {
      type: 'expense', amount: 10000, walletId: wArch.id, categoryId: expCat.id, date: '2026-04-01',
    });
    expect(archWRes.status).toBe(400);
    expect(archWRes.body.error).toBe('Ví này đã ẩn.');

    const archCRes = await sendJson('tuserval', 'POST', '/api/transactions', {
      type: 'expense', amount: 10000, walletId: wCash.id, categoryId: cArch.id, date: '2026-04-01',
    });
    expect(archCRes.status).toBe(400);
    expect(archCRes.body.error).toBe('Hạng mục này đã ẩn.');

    // Same walletId === toWalletId
    const sameW = await sendJson('tuserval', 'POST', '/api/transactions', {
      type: 'transfer', amount: 10000, walletId: wCash.id, toWalletId: wCash.id, date: '2026-04-01',
    });
    expect(sameW.status).toBe(400);
    expect(sameW.body.error).toBe('Ví nhận phải khác ví chuyển.');

    // Date < 2000-01-01 or > 365 days in future
    const oldDate = await sendJson('tuserval', 'POST', '/api/transactions', {
      type: 'expense', amount: 10000, walletId: wCash.id, categoryId: expCat.id, date: '1999-12-31',
    });
    expect(oldDate.status).toBe(400);
    expect(oldDate.body.error).toBe('Ngày không hợp lệ.');

    const dFuture = new Date();
    dFuture.setUTCDate(dFuture.getUTCDate() + 400);
    const farFuture = await sendJson('tuserval', 'POST', '/api/transactions', {
      type: 'expense', amount: 10000, walletId: wCash.id, categoryId: expCat.id, date: dFuture.toISOString().slice(0, 10),
    });
    expect(farFuture.status).toBe(400);
    expect(farFuture.body.error).toBe('Ngày không hợp lệ.');

    // Allow keeping archived wallet/category on edit
    const activeW = (await sendJson('tuserval', 'POST', '/api/wallets', { name: 'Ví sắp ẩn', kind: 'cash' })).body;
    const tx = (await sendJson('tuserval', 'POST', '/api/transactions', {
      type: 'expense', amount: 10000, walletId: activeW.id, categoryId: expCat.id, date: '2026-04-01',
    })).body;
    await sendJson('tuserval', 'PATCH', `/api/wallets/${activeW.id}`, { archived: true });
    const editKeepArch = await sendJson('tuserval', 'PATCH', `/api/transactions/${tx.id}`, { note: 'Giữ ví ẩn' });
    expect(editKeepArch.status).toBe(200);
    expect(editKeepArch.body.note).toBe('Giữ ví ẩn');

    // Debt transaction cannot be edited via /api/transactions
    await sendJson('tuserval', 'POST', '/api/debts', {
      kind: 'lend', counterparty: 'Bạn', principal: 50000, startDate: '2026-04-01', walletId: wCash.id,
    });
    const listAll = await send('tuserval', 'GET', '/api/transactions?type=debt');
    expect(listAll.body.items.length).toBeGreaterThanOrEqual(1);
    const debtTxId = listAll.body.items[0].id;
    const editDebtTx = await sendJson('tuserval', 'PATCH', `/api/transactions/${debtTxId}`, { note: 'Hack' });
    expect(editDebtTx.status).toBe(400);
    expect(editDebtTx.body.error).toBe('Giao dịch này thuộc một khoản nợ, hãy sửa trong mục Công nợ.');
  });

  it('supports pagination (PAGE_SIZE=50) and combined filters (type, walletId, categoryId, from, to)', async () => {
    const wCash = (await send('tuserpage', 'GET', '/api/wallets')).body.items[0];
    const wBank = (await sendJson('tuserpage', 'POST', '/api/wallets', { name: 'Bank', kind: 'bank' })).body;
    const cats = (await send('tuserpage', 'GET', '/api/categories')).body.items;
    const expCat1 = cats.find((c: { kind: string; name: string }) => c.kind === 'expense' && c.name === 'Ăn uống');
    const expCat2 = cats.find((c: { kind: string; name: string }) => c.kind === 'expense' && c.name === 'Đi lại');

    for (let i = 1; i <= 51; i++) {
      const res = await sendJson('tuserpage', 'POST', '/api/transactions', {
        type: 'expense',
        amount: 1000 * i,
        walletId: i === 51 ? wBank.id : wCash.id,
        categoryId: i === 51 ? expCat2.id : expCat1.id,
        date: i === 51 ? '2026-04-15' : '2026-04-01',
        note: `TX ${i}`,
      });
      expect(res.status).toBe(201);
    }

    const p1 = await send('tuserpage', 'GET', '/api/transactions?month=2026-04&page=1');
    expect(p1.body.items).toHaveLength(50);
    expect(p1.body.page).toBe(1);
    expect(p1.body.pageSize).toBe(50);
    expect(p1.body.total).toBe(51);

    const p2 = await send('tuserpage', 'GET', '/api/transactions?month=2026-04&page=2');
    expect(p2.body.items).toHaveLength(1);

    const filtered = await send(
      'tuserpage',
      'GET',
      `/api/transactions?type=expense&walletId=${wBank.id}&categoryId=${expCat2.id}&from=2026-04-10&to=2026-04-20`,
    );
    expect(filtered.status).toBe(200);
    expect(filtered.body.items).toHaveLength(1);
    expect(filtered.body.items[0].note).toBe('TX 51');

    const badRange = await send('tuserpage', 'GET', '/api/transactions?from=2026-04-20&to=2026-04-10');
    expect(badRange.status).toBe(400);
    expect(badRange.body.error).toBe('Khoảng ngày không hợp lệ.');
  });

  it('isolates transactions and wallets/categories between users', async () => {
    const wA = (await send('tuserA', 'GET', '/api/wallets')).body.items[0];
    const cA = (await send('tuserA', 'GET', '/api/categories')).body.items[0];
    const tA = await sendJson('tuserA', 'POST', '/api/transactions', {
      type: 'expense', amount: 10000, walletId: wA.id, categoryId: cA.id, date: '2026-12-01',
    });
    expect(tA.status).toBe(201);

    const cB = (await send('tuserB', 'GET', '/api/categories')).body.items[0];
    const badW = await sendJson('tuserB', 'POST', '/api/transactions', {
      type: 'expense', amount: 10000, walletId: wA.id, categoryId: cB.id, date: '2026-12-01',
    });
    expect(badW.status).toBe(400);
    expect(badW.body.error).toBe('Vui lòng chọn ví.');

    const otherGet = await send('tuserB', 'GET', `/api/transactions/${tA.body.id}`);
    expect(otherGet.status).toBe(404);

    const patch = await sendJson('tuserB', 'PATCH', `/api/transactions/${tA.body.id}`, { amount: 20000 });
    expect(patch.status).toBe(404);

    const del = await send('tuserB', 'DELETE', `/api/transactions/${tA.body.id}`);
    expect(del.status).toBe(404);
  });
});
