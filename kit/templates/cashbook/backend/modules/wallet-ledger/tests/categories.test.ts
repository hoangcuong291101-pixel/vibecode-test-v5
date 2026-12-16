import { describe, expect, it } from 'vitest';
import { send, sendJson } from '../../../core/tests/support/call-api';

describe('categories routes', () => {
  it('R2: requires authentication on all endpoints', async () => {
    expect((await send('anon', 'GET', '/api/categories')).status).toBe(401);
    expect((await sendJson('anon', 'POST', '/api/categories', {
      kind: 'expense', name: 'Test', color: 'c1', icon: 'coffee',
    })).status).toBe(401);
    expect((await sendJson('anon', 'PATCH', '/api/categories/1', { name: 'Test' })).status).toBe(401);
    expect((await send('anon', 'DELETE', '/api/categories/1')).status).toBe(401);
  });

  it('creates 16 default categories on first request and filters by ?kind=', async () => {
    const res = await send('cuser1', 'GET', '/api/categories');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBe(16);

    const exp = await send('cuser1', 'GET', '/api/categories?kind=expense');
    expect(exp.status).toBe(200);
    expect(exp.body.items.every((c: { kind: string }) => c.kind === 'expense')).toBe(true);

    const inc = await send('cuser1', 'GET', '/api/categories?kind=income');
    expect(inc.status).toBe(200);
    expect(inc.body.items.every((c: { kind: string }) => c.kind === 'income')).toBe(true);

    const badKind = await send('cuser1', 'GET', '/api/categories?kind=transfer');
    expect(badKind.status).toBe(400);
    expect(badKind.body.error).toBe('Loại hạng mục không hợp lệ.');
  });

  it('creates, updates, archives and deletes unused category', async () => {
    const created = await sendJson('cuser2', 'POST', '/api/categories', {
      kind: 'expense',
      name: 'Cà phê',
      color: 'c6',
      icon: 'coffee',
    });
    expect(created.status).toBe(201);
    expect(created.body.name).toBe('Cà phê');

    const dup = await sendJson('cuser2', 'POST', '/api/categories', {
      kind: 'expense',
      name: 'cà phê',
      color: 'c1',
      icon: 'coffee',
    });
    expect(dup.status).toBe(400);
    expect(dup.body.error).toBe('Đã có hạng mục tên này.');

    const patched = await sendJson('cuser2', 'PATCH', `/api/categories/${created.body.id}`, {
      name: 'Trà sữa',
      color: 'c2',
      icon: 'utensils',
      archived: true,
    });
    expect(patched.status).toBe(200);
    expect(patched.body.name).toBe('Trà sữa');
    expect(patched.body.color).toBe('c2');
    expect(patched.body.icon).toBe('utensils');
    expect(patched.body.archived).toBe(true);

    const del = await send('cuser2', 'DELETE', `/api/categories/${created.body.id}`);
    expect(del.status).toBe(200);
  });

  it('does not allow owner to change category kind on PATCH and rejects invalid validation/ids', async () => {
    const created = await sendJson('cuser3', 'POST', '/api/categories', {
      kind: 'income',
      name: 'Phụ cấp',
      color: 'c2',
      icon: 'wallet',
    });
    expect(created.status).toBe(201);

    // Owner sending kind change on PATCH: kind remains 'income'
    const ownerPatch = await sendJson('cuser3', 'PATCH', `/api/categories/${created.body.id}`, {
      kind: 'expense',
      name: 'Phụ cấp mới',
    });
    expect(ownerPatch.status).toBe(200);
    expect(ownerPatch.body.kind).toBe('income');
    expect(ownerPatch.body.name).toBe('Phụ cấp mới');

    // Invalid validation
    const badIcon = await sendJson('cuser3', 'POST', '/api/categories', {
      kind: 'expense',
      name: 'Test',
      color: 'c1',
      icon: 'not-an-icon',
    });
    expect(badIcon.status).toBe(400);
    expect(badIcon.body.error).toBe('Biểu tượng không hợp lệ.');

    // Invalid :id
    expect((await sendJson('cuser3', 'PATCH', '/api/categories/0', { name: 'X' })).status).toBe(404);
    expect((await send('cuser3', 'DELETE', '/api/categories/abc')).status).toBe(404);

    // Cross-user isolation
    const otherPatch = await sendJson('cuser4', 'PATCH', `/api/categories/${created.body.id}`, { name: 'Hack' });
    expect(otherPatch.status).toBe(404);
    expect(otherPatch.body.error).toBe('Không tìm thấy hạng mục này.');

    const otherDel = await send('cuser4', 'DELETE', `/api/categories/${created.body.id}`);
    expect(otherDel.status).toBe(404);
  });

  it('enforces 100 category limit per user', async () => {
    const init = await send('cuserlimit', 'GET', '/api/categories');
    const existingCount = init.body.items.length;
    for (let i = existingCount + 1; i <= 100; i++) {
      const res = await sendJson('cuserlimit', 'POST', '/api/categories', {
        kind: 'expense',
        name: `Mục ${i}`,
        color: 'c1',
        icon: 'package',
      });
      expect(res.status).toBe(201);
    }
    const over = await sendJson('cuserlimit', 'POST', '/api/categories', {
      kind: 'expense',
      name: 'Mục 101',
      color: 'c1',
      icon: 'package',
    });
    expect(over.status).toBe(400);
    expect(over.body.error).toBe('Bạn đã có tối đa 100 hạng mục.');
  });
});
