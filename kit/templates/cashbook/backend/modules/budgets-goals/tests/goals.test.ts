import { describe, expect, it } from 'vitest';
import { send, sendJson } from '../../../core/tests/support/call-api';

describe('goals routes', () => {
  it('R2: requires authentication on all endpoints', async () => {
    expect((await send('anon', 'GET', '/api/goals')).status).toBe(401);
    expect((await sendJson('anon', 'POST', '/api/goals', {})).status).toBe(401);
    expect((await sendJson('anon', 'PATCH', '/api/goals/1', {})).status).toBe(401);
    expect((await send('anon', 'DELETE', '/api/goals/1')).status).toBe(401);
    expect((await sendJson('anon', 'POST', '/api/goals/1/contribute', {})).status).toBe(401);
    expect((await sendJson('anon', 'POST', '/api/goals/1/withdraw', {})).status).toBe(401);
    expect((await send('anon', 'GET', '/api/goals/1/history')).status).toBe(401);
  });

  it('creates goal with hidden wallet, handles contribute/withdraw/justAchieved, archive & delete rules, and user isolation', async () => {
    const wBank = (await sendJson('guser1', 'POST', '/api/wallets', { name: 'VCB', kind: 'bank', openingBalance: 10000000 })).body;

    const d = new Date();
    d.setUTCFullYear(d.getUTCFullYear() + 1);
    const futureDate = d.toISOString().slice(0, 10);

    const g1 = await sendJson('guser1', 'POST', '/api/goals', {
      name: 'Mua xe máy',
      targetAmount: 5000000,
      targetDate: futureDate,
      color: 'w2',
      icon: 'bike',
    });
    expect(g1.status).toBe(201);
    expect(g1.body.saved).toBe(0);

    const wDefault = await send('guser1', 'GET', '/api/wallets');
    expect(wDefault.body.items.some((w: { id: number }) => w.id === g1.body.walletId)).toBe(false);
    const wInc = await send('guser1', 'GET', '/api/wallets?includeGoals=1');
    expect(wInc.body.items.some((w: { id: number }) => w.id === g1.body.walletId)).toBe(true);

    const c1 = await sendJson('guser1', 'POST', `/api/goals/${g1.body.id}/contribute`, {
      amount: 5000000,
      walletId: wBank.id,
      note: 'Góp đủ luôn',
    });
    expect(c1.status).toBe(201);
    expect(c1.body.justAchieved).toBe(true);
    expect(c1.body.goal.status).toBe('achieved');

    const wAfter = await send('guser1', 'GET', '/api/wallets');
    expect(wAfter.body.totalBalance).toBe(10000000);
    expect(wAfter.body.goalsBalance).toBe(5000000);

    const badArch = await sendJson('guser1', 'PATCH', `/api/goals/${g1.body.id}`, { archived: true });
    expect(badArch.status).toBe(400);
    expect(badArch.body.error).toBe('Hãy rút hết tiền về ví khác trước khi lưu trữ mục tiêu.');

    const badDel = await send('guser1', 'DELETE', `/api/goals/${g1.body.id}`);
    expect(badDel.status).toBe(400);
    expect(badDel.body.error).toBe('Mục tiêu đã có lịch sử góp, hãy lưu trữ thay vì xoá.');

    const badW = await sendJson('guser1', 'POST', `/api/goals/${g1.body.id}/withdraw`, {
      amount: 6000000,
      walletId: wBank.id,
    });
    expect(badW.status).toBe(400);
    expect(badW.body.error).toContain('Mục tiêu chỉ còn');

    const w1 = await sendJson('guser1', 'POST', `/api/goals/${g1.body.id}/withdraw`, {
      amount: 5000000,
      walletId: wBank.id,
    });
    expect(w1.status).toBe(201);
    expect(w1.body.goal.saved).toBe(0);
    expect(w1.body.goal.achievedAt).toBeNull();

    const archOk = await sendJson('guser1', 'PATCH', `/api/goals/${g1.body.id}`, { archived: true });
    expect(archOk.status).toBe(200);
    expect(archOk.body.archived).toBe(true);

    const hist = await send('guser1', 'GET', `/api/goals/${g1.body.id}/history`);
    expect(hist.status).toBe(200);
    expect(hist.body.items).toHaveLength(2);

    // Cross-user isolation
    expect((await send('guser2', 'GET', `/api/goals/${g1.body.id}/history`)).status).toBe(404);
    expect((await sendJson('guser2', 'PATCH', `/api/goals/${g1.body.id}`, { name: 'Hack' })).status).toBe(404);
    expect((await send('guser2', 'DELETE', `/api/goals/${g1.body.id}`)).status).toBe(404);
    const w2 = (await send('guser2', 'GET', '/api/wallets')).body.items[0];
    expect((await sendJson('guser2', 'POST', `/api/goals/${g1.body.id}/contribute`, { amount: 1000, walletId: w2.id })).status).toBe(404);
    expect((await sendJson('guser2', 'POST', `/api/goals/${g1.body.id}/withdraw`, { amount: 1000, walletId: w2.id })).status).toBe(404);
  });

  it('sorts goals, computes totals, supports PATCH, DELETE without history, overdue status, and validation', async () => {
    const wCash = (await send('gusersort', 'GET', '/api/wallets')).body.items[0];
    await sendJson('gusersort', 'POST', '/api/wallets', { name: 'Ví trùng', kind: 'cash' });

    // Duplicate name with normal wallet
    const dupWallet = await sendJson('gusersort', 'POST', '/api/goals', {
      name: 'ví trùng', targetAmount: 100000, color: 'w1', icon: 'bike',
    });
    expect(dupWallet.status).toBe(400);
    expect(dupWallet.body.error).toBe('Đã có ví hoặc mục tiêu tên này.');

    // Create goals: active without date, active with future date, overdue (via PATCH), and one to delete
    const dFuture = new Date();
    dFuture.setUTCFullYear(dFuture.getUTCFullYear() + 1);
    const gActiveNoDate = (await sendJson('gusersort', 'POST', '/api/goals', {
      name: 'Quỹ A', targetAmount: 1_000_000, color: 'w1', icon: 'bike',
    })).body;
    const gOverdue = (await sendJson('gusersort', 'POST', '/api/goals', {
      name: 'Quỹ Quá Hạn', targetAmount: 2_000_000, targetDate: dFuture.toISOString().slice(0, 10), color: 'w2', icon: 'car',
    })).body;
    const gToDelete = (await sendJson('gusersort', 'POST', '/api/goals', {
      name: 'Quỹ Xoá', targetAmount: 500_000, color: 'w3', icon: 'gift',
    })).body;

    // PATCH to past date -> overdue, plus update name/color/icon/targetAmount
    const patched = await sendJson('gusersort', 'PATCH', `/api/goals/${gOverdue.id}`, {
      name: 'Quỹ Trễ', targetDate: '2024-01-01', targetAmount: 3_000_000, color: 'w4', icon: 'house',
    });
    expect(patched.status).toBe(200);
    expect(patched.body.status).toBe('overdue');
    expect(patched.body.name).toBe('Quỹ Trễ');

    // Invalid date on contribute & withdraw (contribute first so withdraw passes saved >= amount check)
    const badContrib = await sendJson('gusersort', 'POST', `/api/goals/${gActiveNoDate.id}/contribute`, {
      amount: 100000, walletId: wCash.id, date: '1999-01-01',
    });
    expect(badContrib.status).toBe(400);
    expect(badContrib.body.error).toBe('Ngày không hợp lệ.');

    await sendJson('gusersort', 'POST', `/api/goals/${gActiveNoDate.id}/contribute`, {
      amount: 100000, walletId: wCash.id,
    });
    const badWithdraw = await sendJson('gusersort', 'POST', `/api/goals/${gActiveNoDate.id}/withdraw`, {
      amount: 100000, walletId: wCash.id, date: '1999-01-01',
    });
    expect(badWithdraw.status).toBe(400);
    expect(badWithdraw.body.error).toBe('Ngày không hợp lệ.');

    // Withdraw back so totals.saved = 0
    await sendJson('gusersort', 'POST', `/api/goals/${gActiveNoDate.id}/withdraw`, {
      amount: 100000, walletId: wCash.id,
    });

    // Delete goal without history -> 200
    const del = await send('gusersort', 'DELETE', `/api/goals/${gToDelete.id}`);
    expect(del.status).toBe(200);

    // GET sorting: overdue first (rank 0), active (rank 1)
    const list = await send('gusersort', 'GET', '/api/goals');
    expect(list.status).toBe(200);
    expect(list.body.items.map((g: { id: number }) => g.id)).toEqual([gOverdue.id, gActiveNoDate.id]);
    expect(list.body.totals).toEqual({ saved: 0, target: 4_000_000, active: 2 });
  });

  it('enforces 20 goal limit per user', async () => {
    for (let i = 1; i <= 20; i++) {
      const res = await sendJson('guserlimit', 'POST', '/api/goals', {
        name: `Mục tiêu ${i}`, targetAmount: 100000, color: 'w1', icon: 'bike',
      });
      expect(res.status).toBe(201);
    }
    const over = await sendJson('guserlimit', 'POST', '/api/goals', {
      name: 'Mục tiêu 21', targetAmount: 100000, color: 'w1', icon: 'bike',
    });
    expect(over.status).toBe(400);
    expect(over.body.error).toBe('Bạn đã có tối đa 20 mục tiêu.');
  });
});
