// Layer 2: every row of template_dev/features/comments.md "Examples" (posting with uploads) through the comment routes.
import { describe, expect, it } from 'vitest';
import { createTask, makeScenario, sendJson, userId } from '../../../core/tests/support/team-helpers';
import { INVALID, expectError, expectNotAnObjectRefused, imageBytes, insertMany, times, uploadImage } from '../../../core/tests/support/example-helpers';

const EMPTY = 'Bình luận không được để trống.';
const TOO_LONG = 'Bình luận tối đa 2000 ký tự.';
const TEXT_OR_IMAGE = 'Nhập bình luận hoặc gắn ảnh.';
const BLANK_BODIES: Record<string, unknown>[] = [{}, { body: null }, { body: 42 }, { body: [] }, { body: '' }, { body: '   ' }];

describe('comment text', () => {
  it('R3 post and edit store trimmed literal text, accept 2000 emoji and refuse 2001', async () => {
    const s = await makeScenario();
    const task = await createTask(s, {});
    const post = (body: unknown) => sendJson(s.owner, 'POST', `/api/tasks/${task.id}/comments`, body, s.ws);
    const first = await post({ body: '  Á  ' });
    expect(first.status).toBe(201);
    expect(first.body.body).toBe('Á');
    expect((await post({ body: '  <b>Lan</b>\nĐã gửi  ' })).body.body).toBe('<b>Lan</b>\nĐã gửi');
    expect((await post({ body: times('🧪', 2000) })).status).toBe(201);
    await expectError(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { body: times('🧪', 2001) }, 400, TOO_LONG, s.ws);

    const path = `/api/comments/${first.body.id}`;
    expect((await sendJson(s.owner, 'PATCH', path, { body: '  Á  ' }, s.ws)).body.body).toBe('Á');
    expect((await sendJson(s.owner, 'PATCH', path, { body: '  <b>Lan</b>\nĐã gửi  ' }, s.ws)).body.body).toBe('<b>Lan</b>\nĐã gửi');
    expect((await sendJson(s.owner, 'PATCH', path, { body: times('🧪', 2000) }, s.ws)).status).toBe(200);
    await expectError(s.owner, 'PATCH', path, { body: times('🧪', 2001) }, 400, TOO_LONG, s.ws);
  });

  it('empty text: edit says empty, post without attachment asks for text or a picture', async () => {
    const s = await makeScenario();
    const task = await createTask(s, {});
    const comment = await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { body: 'Gốc' }, s.ws);
    for (const input of BLANK_BODIES) {
      await expectError(s.owner, 'PATCH', `/api/comments/${comment.body.id}`, input, 400, EMPTY, s.ws);
      await expectError(s.owner, 'POST', `/api/tasks/${task.id}/comments`, input, 400, TEXT_OR_IMAGE, s.ws);
      await expectError(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { ...input, fileIds: [] }, 400, TEXT_OR_IMAGE, s.ws);
    }
    await expectNotAnObjectRefused(s.owner, 'POST', `/api/tasks/${task.id}/comments`, s.ws);
    await expectNotAnObjectRefused(s.owner, 'PATCH', `/api/comments/${comment.body.id}`, s.ws);
    const list = await sendJson(s.owner, 'GET', `/api/tasks/${task.id}/comments`, undefined, s.ws);
    expect(list.body.items.map((item) => item.body)).toEqual(['Gốc']);
  });

  it('with one valid attachment: an empty body is accepted, 2001 letters are refused', async () => {
    const s = await makeScenario();
    const task = await createTask(s, {});
    const first = await uploadImage(s.owner, imageBytes(), { ws: s.ws });
    const second = await uploadImage(s.owner, imageBytes(21), { ws: s.ws });
    await expectError(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { body: times('x', 2001), fileIds: [second.body.id] }, 400, TOO_LONG, s.ws);
    const accepted = await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { body: '', fileIds: [first.body.id] }, s.ws);
    expect(accepted.status).toBe(201);
    expect(accepted.body.body).toBe('');
    expect((accepted.body.attachments as unknown[]).length).toBe(1);
  });
});

describe('comment limits and ids', () => {
  it('the 500th comment is accepted, the 501st refused', async () => {
    const s = await makeScenario();
    const task = await createTask(s, {});
    const owner = await userId(s.owner);
    const now = new Date().toISOString();
    const rows = Array.from({ length: 499 }, () => [s.ws, task.id, owner, 'Cũ', now, now]);
    await insertMany('INSERT INTO comments (workspace_id, task_id, author_id, body, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)', rows);
    expect((await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { body: 'Thứ 500' }, s.ws)).status).toBe(201);
    await expectError(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { body: 'Thứ 501' }, 400, 'Việc này đã có tối đa 500 bình luận.', s.ws);
  });

  it('path id 0, a missing id or a parent in another workspace is 404', async () => {
    const s = await makeScenario();
    const other = await makeScenario();
    const foreignTask = await createTask(other, {});
    const foreignComment = await sendJson(other.owner, 'POST', `/api/tasks/${foreignTask.id}/comments`, { body: 'Ngoài' }, other.ws);
    for (const id of ['0', '999999', String(foreignTask.id), 'abc']) {
      await expectError(s.owner, 'POST', `/api/tasks/${id}/comments`, { body: 'A' }, 404, 'Không tìm thấy việc này.', s.ws);
    }
    for (const id of ['0', '999999', String(foreignComment.body.id), 'abc']) {
      await expectError(s.owner, 'PATCH', `/api/comments/${id}`, { body: 'A' }, 404, 'Không tìm thấy bình luận này.', s.ws);
    }
  });

  it('fileIds: wrong shapes and ineligible pictures are invalid; five distinct is over the limit; duplicates collapse', async () => {
    const s = await makeScenario();
    const task = await createTask(s, {});
    const path = `/api/tasks/${task.id}/comments`;
    for (const fileIds of ['1', [0], [-1], [1.5], ['1'], [null]]) await expectError(s.owner, 'POST', path, { body: 'A', fileIds }, 400, INVALID, s.ws);
    const theirs = await uploadImage(s.manager, imageBytes(), { ws: s.ws });
    const avatar = await uploadImage(s.owner, imageBytes(), { purpose: 'avatar' });
    for (const id of [theirs.body.id, avatar.body.id, 999999]) await expectError(s.owner, 'POST', path, { body: 'A', fileIds: [id] }, 400, INVALID, s.ws);
    const ids: number[] = [];
    for (let index = 0; index < 5; index += 1) ids.push((await uploadImage(s.owner, imageBytes(20 + index), { ws: s.ws })).body.id);
    await expectError(s.owner, 'POST', path, { fileIds: ids }, 400, 'Mỗi bình luận tối đa 4 ảnh.', s.ws);
    for (const fileIds of [null, undefined, []]) {
      const plain = await sendJson(s.owner, 'POST', path, { body: 'Chữ', fileIds }, s.ws);
      expect(plain.body.attachments).toEqual([]);
    }
    const four = await sendJson(s.owner, 'POST', path, { fileIds: [ids[0], ids[0], ids[1], ids[2], ids[3]] }, s.ws);
    expect(four.status).toBe(201);
    expect((four.body.attachments as { id: number }[]).map((file) => file.id)).toEqual(ids.slice(0, 4));
  });
});
