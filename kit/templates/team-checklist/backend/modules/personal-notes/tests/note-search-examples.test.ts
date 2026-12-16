// Layer 2: examples for note title and body.
import { describe, expect, it } from 'vitest';
import { callApi } from '../../../core/tests/support/auth-helpers';
import { sendJson, uniqueName } from '../../../core/tests/support/team-helpers';
import { INVALID, expectError, expectNotAnObjectRefused, times } from '../../../core/tests/support/example-helpers';

const TITLE_EMPTY = 'Tiêu đề không được để trống.';
const TITLE_LONG = 'Tiêu đề tối đa 120 ký tự.';
const BODY_LONG = 'Nội dung tối đa 5000 ký tự.';

async function account(): Promise<string> {
  const name = uniqueName('nsx');
  await callApi('/api/auth/me', {}, name);
  return name;
}

const q = (term: string) => encodeURIComponent(term);

describe('notes', () => {
  it('R1 title: trimmed, 120 code points kept, empty and 121 refused on create and edit', async () => {
    const name = await account();
    const created = await sendJson(name, 'POST', '/api/notes', { title: ' Sổ ' });
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({ title: 'Sổ', body: '' });
    const path = `/api/notes/${created.body.id}`;
    for (const title of [times('x', 120), times('🧪', 120)]) {
      expect((await sendJson(name, 'POST', '/api/notes', { title })).body.title).toBe(title);
      expect((await sendJson(name, 'PATCH', path, { title })).body.title).toBe(title);
    }
    for (const title of ['', '   ']) {
      await expectError(name, 'POST', '/api/notes', { title }, 400, TITLE_EMPTY);
      await expectError(name, 'PATCH', path, { title }, 400, TITLE_EMPTY);
    }
    await expectError(name, 'POST', '/api/notes', {}, 400, TITLE_EMPTY);
    for (const title of [times('x', 121), times('🧪', 121)]) {
      await expectError(name, 'POST', '/api/notes', { title }, 400, TITLE_LONG);
      await expectError(name, 'PATCH', `/api/notes/${created.body.id}`, { title }, 400, TITLE_LONG);
    }
    expect((await sendJson(name, 'PATCH', `/api/notes/${created.body.id}`, { title: 'Sổ' })).status).toBe(200);
    expect((await sendJson(name, 'DELETE', `/api/notes/${created.body.id}`)).status).toBe(200);
  });

  it('R2 body: kept exactly up to 5000 code points; 5001 refused; omitted keeps; a number is invalid', async () => {
    const name = await account();
    const created = await sendJson(name, 'POST', '/api/notes', { title: 'A', body: ' Chữ ' });
    expect(created.body.body).toBe(' Chữ ');
    const path = `/api/notes/${created.body.id}`;
    for (const body of ['', times('🧪', 5000), ' <b>qa</b>\n\tdòng ']) {
      expect((await sendJson(name, 'POST', '/api/notes', { title: 'B', body })).body.body).toBe(body);
    }
    expect((await sendJson(name, 'PATCH', path, { body: ' Mới ' })).body.body).toBe(' Mới ');
    expect((await sendJson(name, 'PATCH', path, { title: 'Đổi tên' })).body).toMatchObject({ title: 'Đổi tên', body: ' Mới ' });
    for (const body of [times('x', 5001), times('🧪', 5001)]) {
      await expectError(name, 'POST', '/api/notes', { title: 'A', body }, 400, BODY_LONG);
      await expectError(name, 'PATCH', path, { body }, 400, BODY_LONG);
    }
    await expectError(name, 'POST', '/api/notes', { title: 'A', body: 1 }, 400, INVALID);
    await expectError(name, 'PATCH', path, { body: 1 }, 400, INVALID);
    await expectNotAnObjectRefused(name, 'POST', '/api/notes');
    await expectNotAnObjectRefused(name, 'PATCH', path);
  });
});

describe('list and search notes', () => {
  it('R2 a note is found by its title with or without accents, and only by its owner', async () => {
    const name = await account();
    await sendJson(name, 'POST', '/api/notes', { title: 'Mua băng rôn' });
    for (const term of ['băng', 'bang', 'BĂNG RÔN']) {
      expect((await sendJson(name, 'GET', `/api/notes?q=${q(term)}`)).body.items, term).toHaveLength(1);
    }
    expect((await sendJson(name, 'GET', `/api/notes?q=${q('không có')}`)).body.items).toHaveLength(0);
    expect((await sendJson(await account(), 'GET', '/api/notes')).body.items).toHaveLength(0);
  });
});
