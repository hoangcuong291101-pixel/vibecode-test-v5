import { describe, expect, it } from 'vitest';
import { send, sendJson } from '../../../core/tests/support/call-api';

function daysAgoStr(days: number): string {
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
  const d = new Date(`${today}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - days);
  return d.toISOString().slice(0, 10);
}

describe('recurring routes', () => {
  it('R4: requires authentication on all endpoints', async () => {
    expect((await send('anon', 'GET', '/api/recurring')).status).toBe(401);
    expect((await sendJson('anon', 'POST', '/api/recurring', {})).status).toBe(401);
    expect((await send('anon', 'POST', '/api/recurring/run')).status).toBe(401);
    expect((await sendJson('anon', 'PATCH', '/api/recurring/1', {})).status).toBe(401);
    expect((await send('anon', 'DELETE', '/api/recurring/1')).status).toBe(401);
  });

  it('generates past due rows on create, is idempotent on /run, pauses/resumes without catch-up, and keeps transactions on delete', async () => {
    const wallet = (await send('ruser1', 'GET', '/api/wallets')).body.items[0];
    const cats = (await send('ruser1', 'GET', '/api/categories')).body.items;
    const expCat = cats.find((c: { kind: string }) => c.kind === 'expense');

    const today = daysAgoStr(0);
    const twoDaysAgo = daysAgoStr(2);

    const created = await sendJson('ruser1', 'POST', '/api/recurring', {
      type: 'expense',
      amount: 50000,
      walletId: wallet.id,
      categoryId: expCat.id,
      note: 'Cà phê sáng',
      frequency: 'daily',
      startDate: twoDaysAgo,
    });
    expect(created.status).toBe(201);
    expect(created.body.created).toBe(3);

    const run2 = await send('ruser1', 'POST', '/api/recurring/run');
    expect(run2.status).toBe(200);
    expect(run2.body.created).toBe(0);

    const paused = await sendJson('ruser1', 'PATCH', `/api/recurring/${created.body.rule.id}`, { paused: true });
    expect(paused.status).toBe(200);
    expect(paused.body.paused).toBe(true);

    const resumed = await sendJson('ruser1', 'PATCH', `/api/recurring/${created.body.rule.id}`, { paused: false });
    expect(resumed.status).toBe(200);
    expect(resumed.body.paused).toBe(false);
    expect(resumed.body.nextDate >= today).toBe(true);

    const del = await send('ruser1', 'DELETE', `/api/recurring/${created.body.rule.id}`);
    expect(del.status).toBe(200);

    const txs = await send('ruser1', 'GET', '/api/transactions');
    expect(txs.body.items).toHaveLength(3);
    expect(txs.body.items[0].recurringId).toBeNull();

    // Cross-user isolation
    const c2 = (await send('ruser2', 'GET', '/api/categories')).body.items.find((c: { kind: string }) => c.kind === 'expense');
    const bad = await sendJson('ruser2', 'POST', '/api/recurring', {
      type: 'expense', amount: 10000, walletId: wallet.id, categoryId: c2.id, frequency: 'daily', startDate: today,
    });
    expect(bad.status).toBe(400);
  });

  it('supports transfer type, endDate moving to ended, GET sorting (active/paused/ended), and editing frequency/startDate', async () => {
    const wCash = (await send('rusersort', 'GET', '/api/wallets')).body.items[0];
    const wBank = (await sendJson('rusersort', 'POST', '/api/wallets', { name: 'Bank', kind: 'bank' })).body;
    const expCat = (await send('rusersort', 'GET', '/api/categories')).body.items.find((c: { kind: string }) => c.kind === 'expense');

    const today = daysAgoStr(0);
    const yesterday = daysAgoStr(1);

    // 1. Ended rule (startDate = yesterday, endDate = yesterday, daily -> runs once and ends)
    const rEnded = (await sendJson('rusersort', 'POST', '/api/recurring', {
      type: 'expense', amount: 10000, walletId: wCash.id, categoryId: expCat.id,
      frequency: 'daily', startDate: yesterday, endDate: yesterday,
    })).body.rule;
    expect(rEnded.ended).toBe(true);

    // 2. Paused transfer rule
    const rPaused = (await sendJson('rusersort', 'POST', '/api/recurring', {
      type: 'transfer', amount: 200000, walletId: wBank.id, toWalletId: wCash.id,
      frequency: 'monthly', startDate: today,
    })).body.rule;
    await sendJson('rusersort', 'PATCH', `/api/recurring/${rPaused.id}`, { paused: true });

    // 3. Active rule, then edit frequency & startDate
    const rActive = (await sendJson('rusersort', 'POST', '/api/recurring', {
      type: 'expense', amount: 30000, walletId: wCash.id, categoryId: expCat.id,
      frequency: 'weekly', startDate: today,
    })).body.rule;

    const edited = await sendJson('rusersort', 'PATCH', `/api/recurring/${rActive.id}`, {
      frequency: 'monthly',
      startDate: today,
    });
    expect(edited.status).toBe(200);
    expect(edited.body.frequency).toBe('monthly');

    const list = await send('rusersort', 'GET', '/api/recurring');
    expect(list.status).toBe(200);
    expect(list.body.items.map((r: { id: number }) => r.id)).toEqual([rActive.id, rPaused.id, rEnded.id]);

    // Cross-user PATCH/DELETE
    expect((await sendJson('ruser2', 'PATCH', `/api/recurring/${rActive.id}`, { paused: true })).status).toBe(404);
    expect((await send('ruser2', 'DELETE', `/api/recurring/${rActive.id}`)).status).toBe(404);
  });

  it('caps catch-up runs at 60 occurrences and sets archivedBlocked when wallet is archived', async () => {
    const wCash = (await send('rusercap', 'GET', '/api/wallets')).body.items[0];
    const expCat = (await send('rusercap', 'GET', '/api/categories')).body.items.find((c: { kind: string }) => c.kind === 'expense');

    const res = await sendJson('rusercap', 'POST', '/api/recurring', {
      type: 'expense',
      amount: 1000,
      walletId: wCash.id,
      categoryId: expCat.id,
      frequency: 'daily',
      startDate: daysAgoStr(70),
    });
    expect(res.status).toBe(201);
    expect(res.body.created).toBe(60);

    // Archive wallet -> rule becomes archivedBlocked
    await sendJson('rusercap', 'PATCH', `/api/wallets/${wCash.id}`, { archived: true });
    const list = await send('rusercap', 'GET', '/api/recurring');
    expect(list.body.items[0].archivedBlocked).toBe(true);
  });

  it('enforces 50 recurring rules limit per user', async () => {
    const wCash = (await send('ruserlimit', 'GET', '/api/wallets')).body.items[0];
    const expCat = (await send('ruserlimit', 'GET', '/api/categories')).body.items.find((c: { kind: string }) => c.kind === 'expense');
    const today = daysAgoStr(0);

    for (let i = 1; i <= 50; i++) {
      const res = await sendJson('ruserlimit', 'POST', '/api/recurring', {
        type: 'expense', amount: 1000, walletId: wCash.id, categoryId: expCat.id,
        frequency: 'monthly', startDate: today, note: `Định kỳ ${i}`,
      });
      expect(res.status).toBe(201);
    }
    const over = await sendJson('ruserlimit', 'POST', '/api/recurring', {
      type: 'expense', amount: 1000, walletId: wCash.id, categoryId: expCat.id,
      frequency: 'monthly', startDate: today,
    });
    expect(over.status).toBe(400);
    expect(over.body.error).toBe('Bạn đã có tối đa 50 định kỳ.');
  });
});
