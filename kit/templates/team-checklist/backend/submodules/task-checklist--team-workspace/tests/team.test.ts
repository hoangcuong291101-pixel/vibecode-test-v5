// Tests for team-workspace, task-assign, comments, notes and notifications (SPEC "Bảng quyền", "Phạm vi thấy dữ liệu").
import { describe, it, expect } from 'vitest';

import { addDays, todayInVietnam } from '../../../core/utils/dates';

import { fixtureStatusId, createTask, invitePerson, makeScenario, send, sendJson, uniqueName, userId } from '../../../core/tests/support/team-helpers';

const FORBIDDEN = 'Bạn không có quyền làm việc này.';

describe('roles and permissions', () => {
  it('a member creates, edits and deletes tasks they see but cannot open the team list', async () => {
    const s = await makeScenario();
    const created = await sendJson(s.member, 'POST', '/api/tasks', { title: 'Của tôi', status: 'done' }, s.ws);
    expect(created.status).toBe(201);
    expect(created.body.statusId).toBe(await fixtureStatusId(s, 'planned'));
    expect(created.body.assigneeId).toBe(await userId(s.member));
    expect((await sendJson(s.member, 'GET', '/api/tasks', undefined, s.ws)).body.error).toBe(FORBIDDEN);
    const edited = await sendJson(s.member, 'PATCH', `/api/tasks/${created.body.id}`, { title: 'Đổi', priority: 'high' }, s.ws);
    expect(edited.body.title).toBe('Đổi');
    expect(edited.body.permissions).toEqual({ edit: true, delete: true });
    expect((await sendJson(s.member, 'DELETE', `/api/tasks/${created.body.id}`, undefined, s.ws)).status).toBe(200);
    const theirs = await createTask(s, { assigneeId: await userId(s.manager) }, s.manager);
    expect((await sendJson(s.member, 'PATCH', `/api/tasks/${theirs.id}`, { title: 'Đổi' }, s.ws)).status).toBe(404);
    expect((await sendJson(s.member, 'DELETE', `/api/tasks/${theirs.id}`, undefined, s.ws)).status).toBe(404);
    expect((await sendJson(s.manager, 'GET', '/api/tasks', undefined, s.ws)).body.total).toBe(1);
  });

  it('member may change the status of their own task and completedAt follows it', async () => {
    const s = await makeScenario();
    const task = await createTask(s, { assigneeId: await userId(s.member) });
    const done = await sendJson(s.member, 'PATCH', `/api/tasks/${task.id}`, { statusId: await fixtureStatusId(s, 'done') }, s.ws);
    expect(done.status).toBe(200);
    expect(done.body.completedAt).not.toBeNull();
    const back = await sendJson(s.member, 'PATCH', `/api/tasks/${task.id}`, { statusId: await fixtureStatusId(s, 'doing') }, s.ws);
    expect(back.body.completedAt).toBeNull();
  });

});

describe('visibility of a member', () => {
  it('a task given to someone else is 404, with its subtasks and comments, and a reassigned task disappears', async () => {
    const s = await makeScenario();
    const mine = await createTask(s, { title: 'Của tôi', assigneeId: await userId(s.member) });
    const other = await createTask(s, { title: 'Của quản lý', assigneeId: await userId(s.manager) });
    const sub = await sendJson(s.owner, 'POST', `/api/tasks/${other.id}/subtasks`, { title: 'Con' }, s.ws);
    const comment = await sendJson(s.manager, 'POST', `/api/tasks/${other.id}/comments`, { body: 'Xin chào' }, s.ws);

    expect((await sendJson(s.member, 'GET', `/api/tasks/${other.id}`, undefined, s.ws)).status).toBe(404);
    expect((await sendJson(s.member, 'GET', `/api/tasks/${other.id}/comments`, undefined, s.ws)).status).toBe(404);
    expect((await sendJson(s.member, 'POST', `/api/tasks/${other.id}/comments`, { body: 'x' }, s.ws)).status).toBe(404);
    expect((await sendJson(s.member, 'PATCH', `/api/subtasks/${sub.body.id}`, { done: true }, s.ws)).status).toBe(404);
    expect((await sendJson(s.member, 'DELETE', `/api/comments/${comment.body.id}`, undefined, s.ws)).status).toBe(404);
    expect((await sendJson(s.member, 'GET', `/api/tasks/${mine.id}`, undefined, s.ws)).status).toBe(200);

    const search = await sendJson(s.member, 'GET', '/api/search?q=quan%20ly');
    expect(search.body.total).toBe(0);
    expect((await sendJson(s.manager, 'GET', '/api/search?q=quan%20ly')).body.total).toBe(1);

    await sendJson(s.owner, 'PATCH', `/api/tasks/${mine.id}`, { assigneeId: await userId(s.manager) }, s.ws);
    expect((await sendJson(s.member, 'GET', `/api/tasks/${mine.id}`, undefined, s.ws)).status).toBe(404);
  });

  it('a member edits the subtasks of their task; comments follow author rules', async () => {
    const s = await makeScenario();
    const task = await createTask(s, { assigneeId: await userId(s.member) });
    const sub = await sendJson(s.manager, 'POST', `/api/tasks/${task.id}/subtasks`, { title: 'Con' }, s.ws);
    const added = await sendJson(s.member, 'POST', `/api/tasks/${task.id}/subtasks`, { title: 'X' }, s.ws);
    expect(added.status).toBe(201);
    expect(added.body.done).toBe(false);
    expect((await sendJson(s.member, 'PATCH', `/api/subtasks/${sub.body.id}`, { title: 'Đổi' }, s.ws)).body.title).toBe('Đổi');
    expect((await sendJson(s.member, 'PATCH', `/api/subtasks/${sub.body.id}`, { done: true }, s.ws)).body.done).toBe(true);
    expect((await sendJson(s.member, 'DELETE', `/api/subtasks/${added.body.id}`, undefined, s.ws)).status).toBe(200);
    const detail = await sendJson(s.member, 'GET', `/api/tasks/${task.id}`, undefined, s.ws);
    expect(detail.body.subtaskCount).toEqual({ done: 1, total: 1 });

    const own = await sendJson(s.member, 'POST', `/api/tasks/${task.id}/comments`, { body: 'Đã làm' }, s.ws);
    expect(own.status).toBe(201);
    expect(own.body.isMine).toBe(true);
    const byOwner = await sendJson(s.owner, 'POST', `/api/tasks/${task.id}/comments`, { body: 'Cảm ơn' }, s.ws);
    expect((await sendJson(s.member, 'PATCH', `/api/comments/${byOwner.body.id}`, { body: 'Sửa' }, s.ws)).status).toBe(403);
    expect((await sendJson(s.member, 'DELETE', `/api/comments/${byOwner.body.id}`, undefined, s.ws)).status).toBe(403);
    expect((await sendJson(s.manager, 'DELETE', `/api/comments/${own.body.id}`, undefined, s.ws)).status).toBe(200);
  });
});

describe('my tasks', () => {
  it('view=due groups open tasks by day in Vietnam time and puts finished ones in done', async () => {
    const s = await makeScenario();
    const member = await userId(s.member);
    const today = todayInVietnam();
    const day = (offset: number) => addDays(today, offset);
    const plans: [string, string | null, string][] = [
      ['quá hạn', day(-1), 'planned'], ['hôm nay', day(0), 'doing'], ['ngày mai', day(1), 'planned'],
      ['tuần này', day(4), 'planned'], ['sau này', day(10), 'planned'], ['không hạn', null, 'planned'], ['xong', day(-2), 'done'],
    ];
    for (const [title, dueDate, status] of plans) await createTask(s, { title, dueDate, status, assigneeId: member });
    await createTask(s, { title: 'của người khác', assigneeId: await userId(s.manager) });

    const view = (await sendJson(s.member, 'GET', '/api/my-tasks?view=due')).body;
    expect(view.todayDate).toBe(today);
    const titles = (name: string) => (view.groups[name] as { title: string }[]).map((t) => t.title);
    expect(titles('overdue')).toEqual(['quá hạn']);
    expect(titles('today')).toEqual(['hôm nay']);
    expect(titles('tomorrow')).toEqual(['ngày mai']);
    expect(titles('thisWeek')).toEqual(['tuần này']);
    expect(titles('later')).toEqual(['sau này']);
    expect(titles('noDate')).toEqual(['không hạn']);
    expect(titles('done')).toEqual(['xong']);
    expect(view.counts.total).toBe(7);
    const open = await sendJson(s.member, 'GET', '/api/my-tasks?view=open-count');
    expect(open.body).toEqual({ total: 6 });

    const all = (await sendJson(s.member, 'GET', '/api/my-tasks')).body;
    expect(all.total).toBe(7);
    expect(all.items[0].title).toBe('xong');
    expect((await sendJson(s.member, 'GET', `/api/my-tasks?status=${await fixtureStatusId(s, 'planned')}`)).body.total).toBe(5);
    expect((await sendJson(s.member, 'GET', `/api/my-tasks?status=${await fixtureStatusId(s, 'doing')}`)).body.total).toBe(1);
    expect((await sendJson(s.member, 'GET', `/api/my-tasks?view=list&status=${await fixtureStatusId(s, 'done')}`)).body.total).toBe(1);
    expect((await sendJson(s.member, 'GET', `/api/search?q=hom&status=${await fixtureStatusId(s, 'doing')}`)).body.total).toBe(1);
  });
});

describe('team counts', () => {
  it('members carry open and overdue counts and the workspace carries overdue and unassigned counts', async () => {
    const s = await makeScenario();
    const member = await userId(s.member);
    const today = todayInVietnam();
    await createTask(s, { title: 'a', dueDate: addDays(today, -1), assigneeId: member });
    await createTask(s, { title: 'b', dueDate: today, assigneeId: member });
    await createTask(s, { title: 'c', dueDate: addDays(today, -3), status: 'done', assigneeId: member });
    await createTask(s, { title: 'd', dueDate: addDays(today, -2) });
    await createTask(s, { title: 'e' });

    const members = (await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws)).body.items;
    const counts = (name: string) => members.find((m) => m.username === name);
    expect(counts(s.member)?.openTaskCount).toBe(2);
    expect(counts(s.member)?.overdueCount).toBe(1);
    expect(counts(s.manager)?.openTaskCount).toBe(0);
    expect(counts(s.manager)?.overdueCount).toBe(0);

    const workspace = (await sendJson(s.owner, 'GET', '/api/workspace', undefined, s.ws)).body;
    expect(workspace.openTaskCount).toBe(4);
    expect(workspace.overdueCount).toBe(2);
    expect(workspace.unassignedCount).toBe(2);
    const listed = (await sendJson(s.owner, 'GET', '/api/workspaces')).body.items.find((w) => w.id === s.ws);
    expect(listed?.overdueCount).toBe(2);
  });
});

describe('invitations and leaving', () => {
  it('invites by username with the contract errors, then accept joins as member and notifies both sides', async () => {
    const s = await makeScenario();
    expect((await sendJson(s.member, 'POST', '/api/workspace/invitations', { username: s.outsider }, s.ws)).status).toBe(403);
    const missing = await sendJson(s.owner, 'POST', '/api/workspace/invitations', { username: 'khongcoai' }, s.ws);
    expect(missing.body.error).toBe('Không tìm thấy tài khoản này.');
    const already = await sendJson(s.owner, 'POST', '/api/workspace/invitations', { username: s.member }, s.ws);
    expect(already.body.error).toBe('Tài khoản này đã ở trong nhóm.');
    const invitation = await invitePerson(s.ws, s.manager, s.outsider);
    expect(invitation.status).toBe('pending');
    const duplicate = await sendJson(s.owner, 'POST', '/api/workspace/invitations', { username: s.outsider }, s.ws);
    expect(duplicate.body.error).toBe('Tài khoản này đã có lời mời đang chờ.');

    const incoming = await sendJson(s.outsider, 'GET', '/api/invitations');
    expect(incoming.body.items).toHaveLength(1);
    expect((await sendJson(s.member, 'PATCH', `/api/invitations/${invitation.id}`, { action: 'accept' })).status).toBe(404);
    const unread = (await sendJson(s.outsider, 'GET', '/api/notifications')).body;
    expect(unread.items[0].type).toBe('invited');
    expect(unread.unread).toBe(1);

    expect((await sendJson(s.outsider, 'PATCH', `/api/invitations/${invitation.id}`, { action: 'accept' })).body.status).toBe('accepted');
    const mine = (await sendJson(s.outsider, 'GET', '/api/workspaces')).body.items;
    expect(mine.find((w) => w.id === s.ws)?.role).toBe('member');
    expect((await sendJson(s.outsider, 'GET', '/api/invitations')).body.items).toHaveLength(0);
    const answer = (await sendJson(s.manager, 'GET', '/api/notifications')).body.items[0];
    expect(answer.type).toBe('invite_accepted');
    expect((answer.actor as { displayName: string }).displayName).toBe(s.outsider);
  });

  it('leaving moves the open tasks to unassigned, keeps finished ones, and the owner cannot leave', async () => {
    const s = await makeScenario();
    const member = await userId(s.member);
    const open = await createTask(s, { title: 'Đang mở', assigneeId: member });
    const finished = await createTask(s, { title: 'Đã xong', assigneeId: member, status: 'done' });
    expect(await sendJson(s.owner, 'DELETE', `/api/workspace/members/${await userId(s.owner)}`, undefined, s.ws)).toEqual({ status: 400, body: { error: 'Hãy chuyển quyền chủ nhóm trước khi rời nhóm.' } });
    expect((await sendJson(s.manager, 'DELETE', `/api/workspace/members/${member}`, undefined, s.ws)).status).toBe(403);
    expect((await sendJson(s.member, 'DELETE', `/api/workspace/members/${member}`, undefined, s.ws)).status).toBe(200);
    expect((await sendJson(s.member, 'GET', '/api/workspace', undefined, s.ws)).status).toBe(403);
    expect((await sendJson(s.owner, 'GET', `/api/tasks/${open.id}`, undefined, s.ws)).body.assigneeId).toBeNull();
    expect((await sendJson(s.owner, 'GET', `/api/tasks/${finished.id}`, undefined, s.ws)).body.assigneeId).toBe(member);
  });
});

describe('personal notes', () => {
  it('each account sees only its own notes and cannot touch another account note', async () => {
    const alice = uniqueName('ann');
    const bob = uniqueName('bob');
    await send(alice, 'GET', '/api/notes');
    const note = await sendJson(alice, 'POST', '/api/notes', { title: 'Ý tưởng Tết', body: 'Viết bài' });
    expect(note.status).toBe(201);
    expect((await sendJson(alice, 'GET', '/api/notes?q=y%20tuong')).body.items).toHaveLength(1);
    expect((await sendJson(bob, 'GET', '/api/notes')).body.items).toHaveLength(0);
    expect((await sendJson(bob, 'PATCH', `/api/notes/${note.body.id}`, { title: 'Hack' })).status).toBe(404);
    expect((await sendJson(bob, 'DELETE', `/api/notes/${note.body.id}`)).status).toBe(404);
    expect(await sendJson(alice, 'POST', '/api/notes', { title: '  ' })).toEqual({ status: 400, body: { error: 'Tiêu đề không được để trống.' } });
    expect((await sendJson(alice, 'PATCH', `/api/notes/${note.body.id}`, { body: 'Mới' })).body.body).toBe('Mới');
    expect((await sendJson(alice, 'DELETE', `/api/notes/${note.body.id}`)).status).toBe(200);
  });
});

describe('notifications', () => {
  it('assigning, commenting and status changes notify the right people and never the actor', async () => {
    const s = await makeScenario();
    const member = await userId(s.member);
    const task = await createTask(s, { assigneeId: member });
    const memberList = (await sendJson(s.member, 'GET', '/api/notifications')).body;
    expect(memberList.items.map((n) => n.type)).toEqual(['assigned', 'invited']);
    expect(memberList.items[0].taskTitle).toBe('Việc thử');
    const ownerBefore = (await sendJson(s.owner, 'GET', '/api/notifications')).body.items;
    expect(ownerBefore.every((n) => n.type === 'invite_accepted')).toBe(true);

    await sendJson(s.member, 'POST', `/api/tasks/${task.id}/comments`, { body: 'Xong phần một' }, s.ws);
    const ownerList = (await sendJson(s.owner, 'GET', '/api/notifications')).body;
    expect(ownerList.items[0].type).toBe('commented');
    expect(ownerList.unread).toBeGreaterThanOrEqual(1);
    expect((await sendJson(s.member, 'GET', '/api/notifications')).body.items[0].type).toBe('assigned');

    await sendJson(s.owner, 'PATCH', `/api/tasks/${task.id}`, { statusId: await fixtureStatusId(s, 'doing') }, s.ws);
    expect((await sendJson(s.member, 'GET', '/api/notifications')).body.items[0].type).toBe('status_changed');
    // The member who was reassigned away can no longer read the task through the notification.
    await sendJson(s.owner, 'PATCH', `/api/tasks/${task.id}`, { assigneeId: await userId(s.manager) }, s.ws);
    expect((await sendJson(s.member, 'GET', '/api/notifications')).body.items.find((n) => n.type === 'assigned')?.taskTitle).toBeNull();
  });

  it('marks one or all notifications as read, only for the recipient', async () => {
    const s = await makeScenario();
    await createTask(s, { assigneeId: await userId(s.member) });
    const first = (await sendJson(s.member, 'GET', '/api/notifications')).body.items[0];
    expect((await sendJson(s.manager, 'PATCH', `/api/notifications/${first.id}`, { read: true })).status).toBe(404);
    const read = await sendJson(s.member, 'PATCH', `/api/notifications/${first.id}`, { read: true });
    expect(read.body.readAt).not.toBeNull();
    expect((await sendJson(s.member, 'GET', '/api/notifications/unread-count')).body.unread).toBe(1);
    expect((await send(s.member, 'POST', '/api/notifications/read-all')).status).toBe(200);
    expect((await sendJson(s.member, 'GET', '/api/notifications/unread-count')).body.unread).toBe(0);
  });
});

describe('labels', () => {
  it('managers manage them and members only read', async () => {
    const s = await makeScenario();
    expect((await sendJson(s.member, 'POST', '/api/labels', { name: 'Gấp', color: 'red' }, s.ws)).status).toBe(403);
    const label = await sendJson(s.manager, 'POST', '/api/labels', { name: 'Gấp', color: 'red' }, s.ws);
    expect(label.status).toBe(201);
    expect((await sendJson(s.manager, 'POST', '/api/labels', { name: 'gap', color: 'blue' }, s.ws)).body.error).toBe('Đã có nhãn tên này.');
    const task = await createTask(s, { labelIds: [label.body.id] });
    expect(task.labels).toHaveLength(1);
    expect((await sendJson(s.member, 'GET', '/api/labels', undefined, s.ws)).status).toBe(200);
    expect((await sendJson(s.manager, 'GET', `/api/tasks?label=${label.body.id}`, undefined, s.ws)).body.total).toBe(1);
    expect((await sendJson(s.manager, 'GET', '/api/sections', undefined, s.ws)).status).toBe(404);
  });

});
