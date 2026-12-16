import { describe, expect, it } from 'vitest';
import { send, sendJson } from '../../../core/tests/support/call-api';

describe('wallets routes', () => {
  it('R1: requires authentication on all endpoints', async () => {
    expect((await send('anon', 'GET', '/api/wallets')).status).toBe(401);
    expect((await sendJson('anon', 'POST', '/api/wallets', { name: 'Ví', kind: 'cash' })).status).toBe(401);
    expect((await sendJson('anon', 'PATCH', '/api/wallets/1', { name: 'Ví' })).status).toBe(401);
    expect((await send('anon', 'DELETE', '/api/wallets/1')).status).toBe(401);
  });

  it('creates starter wallet Tiền mặt once and does not bring it back if deleted', async () => {
    const first = await send('wuser1', 'GET', '/api/wallets');
    expect(first.status).toBe(200);
    expect(first.body.items).toHaveLength(1);
    expect(first.body.items[0].name).toBe('Tiền mặt');
    expect(first.body.items[0].balance).toBe(0);

    const del = await send('wuser1', 'DELETE', `/api/wallets/${first.body.items[0].id}`);
    expect(del.status).toBe(200);

    const again = await send('wuser1', 'GET', '/api/wallets');
    expect(again.body.items).toHaveLength(0);
  });

  it('creates wallet with unused color default, rejects duplicate name and invalid color', async () => {
    const c1 = await sendJson('wuser2', 'POST', '/api/wallets', { name: 'Vietcombank', kind: 'bank', openingBalance: 30000000 });
    expect(c1.status).toBe(201);
    expect(c1.body.color).toBe('w1');
    expect(c1.body.balance).toBe(30000000);

    const c2 = await sendJson('wuser2', 'POST', '/api/wallets', { name: 'MoMo', kind: 'ewallet', color: 'w5' });
    expect(c2.status).toBe(201);
    expect(c2.body.color).toBe('w5');

    const dup = await sendJson('wuser2', 'POST', '/api/wallets', { name: '  vietcombank  ', kind: 'bank' });
    expect(dup.status).toBe(400);
    expect(dup.body.error).toBe('Đã có ví tên này.');

    const badColor = await sendJson('wuser2', 'POST', '/api/wallets', { name: 'Tech', kind: 'bank', color: 'w99' });
    expect(badColor.status).toBe(400);
    expect(badColor.body.error).toBe('Màu không hợp lệ.');
  });

  it('updates wallet name, color, openingBalance, archived, and tracks monthTransactionCount', async () => {
    const w = (await sendJson('wuserpatch', 'POST', '/api/wallets', {
      name: 'Ví cũ',
      kind: 'cash',
      openingBalance: 100000,
    })).body;
    const cats = (await send('wuserpatch', 'GET', '/api/categories')).body.items;
    const expCat = cats.find((c: { kind: string }) => c.kind === 'expense');

    const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
    await sendJson('wuserpatch', 'POST', '/api/transactions', {
      type: 'expense',
      amount: 20000,
      walletId: w.id,
      categoryId: expCat.id,
      date: today,
    });

    const patched = await sendJson('wuserpatch', 'PATCH', `/api/wallets/${w.id}`, {
      name: 'Ví mới',
      color: 'w7',
      openingBalance: 250000,
      archived: true,
    });
    expect(patched.status).toBe(200);
    expect(patched.body.name).toBe('Ví mới');
    expect(patched.body.color).toBe('w7');
    expect(patched.body.openingBalance).toBe(250000);
    expect(patched.body.balance).toBe(230000);
    expect(patched.body.archived).toBe(true);
    expect(patched.body.monthTransactionCount).toBe(1);
    expect(patched.body.transactionCount).toBe(1);

    // Archived wallet is excluded from totalBalance
    const list = await send('wuserpatch', 'GET', '/api/wallets');
    expect(list.body.totalBalance).toBe(0);

    // Duplicate name on PATCH is rejected
    const starter = list.body.items.find((x: { name: string }) => x.name === 'Tiền mặt');
    const dupPatch = await sendJson('wuserpatch', 'PATCH', `/api/wallets/${w.id}`, { name: starter.name });
    expect(dupPatch.status).toBe(400);
    expect(dupPatch.body.error).toBe('Đã có ví tên này.');
  });

  it('blocks direct PATCH and DELETE on goal wallets and returns 404 for invalid :id', async () => {
    const goal = (await sendJson('wusergoal', 'POST', '/api/goals', {
      name: 'Quỹ dự phòng',
      targetAmount: 1000000,
      color: 'w3',
      icon: 'shield',
    })).body;

    const patchGoalWallet = await sendJson('wusergoal', 'PATCH', `/api/wallets/${goal.walletId}`, { name: 'Đổi tên' });
    expect(patchGoalWallet.status).toBe(404);
    expect(patchGoalWallet.body.error).toBe('Không tìm thấy ví này.');

    const delGoalWallet = await send('wusergoal', 'DELETE', `/api/wallets/${goal.walletId}`);
    expect(delGoalWallet.status).toBe(404);
    expect(delGoalWallet.body.error).toBe('Không tìm thấy ví này.');

    for (const badId of ['0', '-1', 'abc']) {
      const p = await sendJson('wusergoal', 'PATCH', `/api/wallets/${badId}`, { name: 'X' });
      expect(p.status).toBe(404);
      const d = await send('wusergoal', 'DELETE', `/api/wallets/${badId}`);
      expect(d.status).toBe(404);
    }
  });

  it('enforces 50 wallet limit per user', async () => {
    // Starter wallet = 1, create 49 more -> 50 total
    const first = await send('wuserlimit', 'GET', '/api/wallets');
    expect(first.body.items).toHaveLength(1);
    for (let i = 2; i <= 50; i++) {
      const res = await sendJson('wuserlimit', 'POST', '/api/wallets', { name: `Ví ${i}`, kind: 'other' });
      expect(res.status).toBe(201);
    }
    const over = await sendJson('wuserlimit', 'POST', '/api/wallets', { name: 'Ví 51', kind: 'other' });
    expect(over.status).toBe(400);
    expect(over.body.error).toBe('Bạn đã có tối đa 50 ví.');
  });

  it('isolates wallets between two users', async () => {
    const created = await sendJson('wuser3', 'POST', '/api/wallets', { name: 'Ví riêng', kind: 'cash' });
    expect(created.status).toBe(201);
    const id = created.body.id;

    const otherPatch = await sendJson('wuser4', 'PATCH', `/api/wallets/${id}`, { name: 'Hack' });
    expect(otherPatch.status).toBe(404);
    expect(otherPatch.body.error).toBe('Không tìm thấy ví này.');

    const otherDel = await send('wuser4', 'DELETE', `/api/wallets/${id}`);
    expect(otherDel.status).toBe(404);
  });
});
