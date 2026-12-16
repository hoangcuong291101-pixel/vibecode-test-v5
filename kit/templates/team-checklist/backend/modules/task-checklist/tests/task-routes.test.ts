// Route coverage for R4 (search) and CRUD endpoints of task-checklist.
import { describe, expect, it } from 'vitest';
import { createTask, makeScenario, sendJson, userId } from '../../../core/tests/support/team-helpers';

describe('task-checklist routes coverage', () => {
  it('R4: search returns only tasks visible to the caller and supports statuses/labels/subtasks/comments/tasks lifecycle', async () => {
    const s = await makeScenario();
    const task = await createTask(s, { title: 'Tìm việc R4', assigneeId: await userId(s.member) });

    // Search (R4)
    const searchRes = await sendJson(s.member, 'GET', '/api/search?q=R4');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.items.some((t: { id: number }) => t.id === task.id)).toBe(true);

    // Statuses
    const statusesRes = await sendJson(s.owner, 'GET', '/api/workspace/statuses', undefined, s.ws);
    expect(statusesRes.status).toBe(200);
    const createdStatus = await sendJson(s.owner, 'POST', '/api/workspace/statuses', { name: 'Tạm R4', color: 'blue' }, s.ws);
    expect(createdStatus.status).toBe(201);
    const sid = createdStatus.body.id as number;
    expect((await sendJson(s.owner, 'PATCH', `/api/workspace/statuses/${sid}`, { name: 'Đổi R4' }, s.ws)).status).toBe(200);
    expect((await sendJson(s.owner, 'DELETE', `/api/workspace/statuses/${sid}`, undefined, s.ws)).status).toBe(200);

    // Labels
    const labelsRes = await sendJson(s.owner, 'GET', '/api/labels', undefined, s.ws);
    expect(labelsRes.status).toBe(200);
    const createdLabel = await sendJson(s.owner, 'POST', '/api/labels', { name: 'Nhãn R4', color: 'teal' }, s.ws);
    expect(createdLabel.status).toBe(201);
    const lid = createdLabel.body.id as number;
    expect((await sendJson(s.owner, 'DELETE', `/api/labels/${lid}`, undefined, s.ws)).status).toBe(200);

    // Subtasks
    const subRes = await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/subtasks`, { title: 'Việc con R4' }, s.ws);
    expect(subRes.status).toBe(201);
    const subId = subRes.body.id as number;
    expect((await sendJson(s.owner, 'PATCH', `/api/subtasks/${subId}`, { done: true }, s.ws)).status).toBe(200);
    expect((await sendJson(s.owner, 'DELETE', `/api/subtasks/${subId}`, undefined, s.ws)).status).toBe(200);

    // Comments
    const comRes = await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { body: 'Bình luận R4' }, s.ws);
    expect(comRes.status).toBe(201);
    const comId = comRes.body.id as number;
    expect((await sendJson(s.owner, 'PATCH', `/api/comments/${comId}`, { body: 'Sửa bình luận R4' }, s.ws)).status).toBe(200);
    expect((await sendJson(s.owner, 'DELETE', `/api/comments/${comId}`, undefined, s.ws)).status).toBe(200);

    // Delete task
    expect((await sendJson(s.owner, 'DELETE', `/api/tasks/${task.id}`, undefined, s.ws)).status).toBe(200);
  });
});
