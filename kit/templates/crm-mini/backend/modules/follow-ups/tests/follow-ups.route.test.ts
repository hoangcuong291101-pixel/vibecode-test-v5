import { describe, expect, it } from 'vitest';
import { makeScenario, send, sendJson } from '../../../core/tests/support/team-helpers';
import { expectError } from '../../../core/tests/support/example-helpers';

async function getUserId(name: string): Promise<number> {
  const res = await sendJson(name, 'GET', '/api/auth/me');
  return res.body.user.id;
}

function vnDateOffset(days: number): string {
  const d = new Date(Date.now() + 7 * 3600_000 + days * 86400_000);
  return d.toISOString().slice(0, 10);
}

describe('follow-ups module routes', () => {
  it('R1: validates title, workspace contactId and defaults ownerId to creator', async () => {
    const s = await makeScenario();
    const memberId = await getUserId(s.member);
    const contact = await sendJson(s.member, 'POST', '/api/workspace/contacts', { name: 'Khách FollowUp' }, s.ws);

    const s2 = await makeScenario();
    const foreignContact = await sendJson(s2.owner, 'POST', '/api/workspace/contacts', { name: 'Khách ngoài' }, s2.ws);

    await expectError(s.member, 'POST', '/api/workspace/follow-ups', { contactId: contact.body.id, title: '   ', dueDate: vnDateOffset(0) }, 400, 'Tiêu đề nhắc việc không được để trống.', s.ws);
    await expectError(s.member, 'POST', '/api/workspace/follow-ups', { contactId: foreignContact.body.id, title: 'Gọi lại', dueDate: vnDateOffset(0) }, 400, 'Không tìm thấy khách hàng trong nhóm.', s.ws);

    const created = await sendJson(s.member, 'POST', '/api/workspace/follow-ups', {
      contactId: contact.body.id,
      title: 'Gọi tư vấn gói năm',
      dueDate: vnDateOffset(0),
      dueTime: '14:30',
    }, s.ws);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      title: 'Gọi tư vấn gói năm',
      ownerId: memberId,
      doneAt: null,
    });
  });

  it('R2: enforces member vs owner/manager assignment and mutation permissions', async () => {
    const s = await makeScenario();
    const ownerId = await getUserId(s.owner);
    const memberId = await getUserId(s.member);
    const contact = await sendJson(s.owner, 'POST', '/api/workspace/contacts', { name: 'Khách Quyền' }, s.ws);

    // member không giao nhắc cho người khác -> 403
    expect((await send(s.member, 'POST', '/api/workspace/follow-ups', {
      contactId: contact.body.id,
      title: 'Giao cho owner',
      dueDate: vnDateOffset(0),
      ownerId,
    }, s.ws)).status).toBe(403);

    // manager giao nhắc cho member -> 201
    const assigned = await sendJson(s.manager, 'POST', '/api/workspace/follow-ups', {
      contactId: contact.body.id,
      title: 'Gọi khách VIP',
      dueDate: vnDateOffset(0),
      ownerId: memberId,
    }, s.ws);
    expect(assigned.status).toBe(201);

    // owner tạo nhắc cho chính owner -> member không sửa/xoá/đánh dấu được -> 403
    const ownerTask = await sendJson(s.owner, 'POST', '/api/workspace/follow-ups', {
      contactId: contact.body.id,
      title: 'Việc của owner',
      dueDate: vnDateOffset(0),
    }, s.ws);
    expect((await send(s.member, 'PATCH', `/api/workspace/follow-ups/${ownerTask.body.id}`, { done: true }, s.ws)).status).toBe(403);
    expect((await send(s.member, 'DELETE', `/api/workspace/follow-ups/${ownerTask.body.id}`, undefined, s.ws)).status).toBe(403);

    // member đánh dấu xong nhắc giao cho mình -> 200
    expect((await send(s.member, 'PATCH', `/api/workspace/follow-ups/${assigned.body.id}`, { done: true }, s.ws)).status).toBe(200);
  });

  it('R3 & R4: categorizes tabs in VN timezone, filters ownerId by role, and toggles doneAt', async () => {
    const s = await makeScenario();
    const memberId = await getUserId(s.member);
    const ownerId = await getUserId(s.owner);
    const contact = await sendJson(s.owner, 'POST', '/api/workspace/contacts', { name: 'Khách Tab' }, s.ws);

    const fOverdue = await sendJson(s.member, 'POST', '/api/workspace/follow-ups', { contactId: contact.body.id, title: 'Quá hạn', dueDate: vnDateOffset(-1) }, s.ws);
    const fToday = await sendJson(s.member, 'POST', '/api/workspace/follow-ups', { contactId: contact.body.id, title: 'Hôm nay', dueDate: vnDateOffset(0) }, s.ws);
    const fUpcoming = await sendJson(s.member, 'POST', '/api/workspace/follow-ups', { contactId: contact.body.id, title: 'Sắp tới', dueDate: vnDateOffset(2) }, s.ws);
    await sendJson(s.owner, 'POST', '/api/workspace/follow-ups', { contactId: contact.body.id, title: 'Của owner', dueDate: vnDateOffset(0) }, s.ws);

    // member mặc định chỉ thấy của mình
    const todayRes = await sendJson(s.member, 'GET', '/api/workspace/follow-ups?tab=today', undefined, s.ws);
    expect(todayRes.status).toBe(200);
    expect(todayRes.body.items).toHaveLength(1);
    expect(todayRes.body.items[0].id).toBe(fToday.body.id);
    expect(todayRes.body.counts).toMatchObject({ today: 1, overdue: 1, upcoming: 1, done: 0 });

    // member lọc ownerId người khác -> 403
    expect((await send(s.member, 'GET', `/api/workspace/follow-ups?tab=today&ownerId=${ownerId}`, undefined, s.ws)).status).toBe(403);

    // manager lọc được theo memberId
    const mgrView = await sendJson(s.manager, 'GET', `/api/workspace/follow-ups?tab=overdue&ownerId=${memberId}`, undefined, s.ws);
    expect(mgrView.status).toBe(200);
    expect(mgrView.body.items).toHaveLength(1);
    expect(mgrView.body.items[0].id).toBe(fOverdue.body.id);

    // Đánh dấu xong -> ghi doneAt, chuyển sang tab done; bỏ đánh dấu -> xoá doneAt
    const doneRes = await sendJson(s.member, 'PATCH', `/api/workspace/follow-ups/${fUpcoming.body.id}`, { done: true }, s.ws);
    expect(doneRes.body.doneAt).toBeTruthy();

    const undoneRes = await sendJson(s.member, 'PATCH', `/api/workspace/follow-ups/${fUpcoming.body.id}`, { done: false }, s.ws);
    expect(undoneRes.body.doneAt).toBeNull();
    expect((await sendJson(s.member, 'GET', `/api/workspace/contacts/${contact.body.id}/follow-ups`, undefined, s.ws)).body.items).toHaveLength(4);
  });
});
