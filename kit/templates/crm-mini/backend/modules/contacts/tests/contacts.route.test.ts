import { describe, expect, it } from 'vitest';
import { makeScenario, send, sendJson, uniqueName } from '../../../core/tests/support/team-helpers';
import { expectError } from '../../../core/tests/support/example-helpers';

async function getUserId(name: string): Promise<number> {
  const res = await sendJson(name, 'GET', '/api/auth/me');
  return res.body.user.id;
}

describe('contacts module routes', () => {
  it('R1: validates name, email, workspace ownerId and defaults ownerId to creator', async () => {
    const s = await makeScenario();
    const memberId = await getUserId(s.member);
    const outsiderId = await getUserId(s.outsider);

    await expectError(s.member, 'POST', '/api/workspace/contacts', { name: '   ' }, 400, 'Tên khách hàng không được để trống.', s.ws);
    await expectError(s.member, 'POST', '/api/workspace/contacts', { name: 'Khách A', email: 'sai-dinh-dang' }, 400, 'Email chưa đúng định dạng.', s.ws);
    await expectError(s.owner, 'POST', '/api/workspace/contacts', { name: 'Khách B', ownerId: outsiderId }, 400, 'Người phụ trách không phải thành viên nhóm.', s.ws);

    const created = await sendJson(s.member, 'POST', '/api/workspace/contacts', {
      type: 'person',
      name: 'Nguyễn Minh Tuấn',
      company: 'Công ty Ánh Dương',
      phone: '0901234567',
      email: 'tuan@anhduong.vn',
    }, s.ws);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      name: 'Nguyễn Minh Tuấn',
      type: 'person',
      ownerId: memberId,
      ownerLeft: false,
    });
  });

  it('R2: enforces member vs manager/owner permissions on update, delete and owner reassignment', async () => {
    const s = await makeScenario();
    const ownerId = await getUserId(s.owner);
    const memberId = await getUserId(s.member);

    const ownerContact = await sendJson(s.owner, 'POST', '/api/workspace/contacts', { name: 'Khách của Owner' }, s.ws);
    const memberContact = await sendJson(s.member, 'POST', '/api/workspace/contacts', { name: 'Khách của Member' }, s.ws);

    // member xem được khách của owner
    const detail = await sendJson(s.member, 'GET', `/api/workspace/contacts/${ownerContact.body.id}`, undefined, s.ws);
    expect(detail.status).toBe(200);

    // member không sửa/xoá được khách người khác
    expect((await send(s.member, 'PATCH', `/api/workspace/contacts/${ownerContact.body.id}`, { name: 'Đổi' }, s.ws)).status).toBe(403);
    expect((await send(s.member, 'DELETE', `/api/workspace/contacts/${ownerContact.body.id}`, undefined, s.ws)).status).toBe(403);

    // member không đổi được ownerId khách của mình
    expect((await send(s.member, 'PATCH', `/api/workspace/contacts/${memberContact.body.id}`, { ownerId }, s.ws)).status).toBe(403);

    // member sửa được thông tin khác của khách mình phụ trách
    const selfEdit = await sendJson(s.member, 'PATCH', `/api/workspace/contacts/${memberContact.body.id}`, { phone: '0988888888' }, s.ws);
    expect(selfEdit.status).toBe(200);
    expect(selfEdit.body.phone).toBe('0988888888');

    // manager sửa và đổi người phụ trách khách của owner sang member
    const mgrEdit = await sendJson(s.manager, 'PATCH', `/api/workspace/contacts/${ownerContact.body.id}`, {
      name: 'Khách đã giao',
      ownerId: memberId,
    }, s.ws);
    expect(mgrEdit.status).toBe(200);
    expect(mgrEdit.body).toMatchObject({ name: 'Khách đã giao', ownerId: memberId });
  });

  it('R3: searches accent-insensitively across fields, filters by type/label/owner and paginates', async () => {
    const s = await makeScenario();
    const memberId = await getUserId(s.member);

    const vipLabel = await sendJson(s.owner, 'POST', '/api/workspace/labels', { name: 'Khách VIP', color: 'teal' }, s.ws);
    expect(vipLabel.status).toBe(201);

    await sendJson(s.owner, 'POST', '/api/workspace/contacts', {
      type: 'person',
      name: 'Trần Thị Hương',
      company: 'Sài Gòn Tech',
      phone: '0912000111',
      email: 'huong@sgtech.vn',
      labelIds: [vipLabel.body.id],
    }, s.ws);
    await sendJson(s.member, 'POST', '/api/workspace/contacts', {
      type: 'company',
      name: 'Công ty Bình Minh',
      phone: '0987654321',
    }, s.ws);

    // Tìm không dấu theo tên
    const byName = await sendJson(s.member, 'GET', '/api/workspace/contacts?q=tran%20thi%20huong', undefined, s.ws);
    expect(byName.status).toBe(200);
    expect(byName.body.items).toHaveLength(1);
    expect(byName.body.total).toBe(1);

    // Tìm theo công ty không dấu
    const byCompany = await sendJson(s.member, 'GET', '/api/workspace/contacts?q=sai%20gon', undefined, s.ws);
    expect(byCompany.body.items).toHaveLength(1);

    // Lọc theo label & type & owner
    const byLabel = await sendJson(s.member, 'GET', `/api/workspace/contacts?labelId=${vipLabel.body.id}`, undefined, s.ws);
    expect(byLabel.body.items).toHaveLength(1);

    const byOwner = await sendJson(s.member, 'GET', `/api/workspace/contacts?ownerId=${memberId}&type=company`, undefined, s.ws);
    expect(byOwner.body.items).toHaveLength(1);
    expect(byOwner.body.items[0].name).toBe('Công ty Bình Minh');

    // Phân trang
    const page1 = await sendJson(s.member, 'GET', '/api/workspace/contacts?page=1&limit=1', undefined, s.ws);
    expect(page1.body.items).toHaveLength(1);
    expect(page1.body.total).toBe(2);
  });

  it('R4: manages labels (roles, unique accent-insensitive name, max 30, cascade unlink on delete)', async () => {
    const s = await makeScenario();
    expect((await send(s.member, 'POST', '/api/workspace/labels', { name: 'Thử' }, s.ws)).status).toBe(403);

    const lb = await sendJson(s.owner, 'POST', '/api/workspace/labels', { name: 'Tiềm năng', color: 'green' }, s.ws);
    expect(lb.status).toBe(201);
    expect((await sendJson(s.member, 'GET', '/api/workspace/labels', undefined, s.ws)).body.items).toHaveLength(1);
    expect((await sendJson(s.manager, 'PATCH', `/api/workspace/labels/${lb.body.id}`, { name: 'Tiềm năng', color: 'blue' }, s.ws)).status).toBe(200);

    // Trùng không phân biệt dấu/hoa thường -> 409
    expect((await send(s.manager, 'POST', '/api/workspace/labels', { name: 'TIEM NANG', color: 'blue' }, s.ws)).status).toBe(409);

    // Gắn vào khách rồi xoá nhãn -> gỡ khỏi khách
    const contact = await sendJson(s.owner, 'POST', '/api/workspace/contacts', {
      name: 'Khách gắn nhãn',
      labelIds: [lb.body.id],
    }, s.ws);
    expect((contact.body.labels as unknown[]).length).toBe(1);

    expect((await send(s.member, 'DELETE', `/api/workspace/labels/${lb.body.id}`, undefined, s.ws)).status).toBe(403);
    expect((await send(s.manager, 'DELETE', `/api/workspace/labels/${lb.body.id}`, undefined, s.ws)).status).toBe(200);

    const afterDelete = await sendJson(s.owner, 'GET', `/api/workspace/contacts/${contact.body.id}`, undefined, s.ws);
    expect((afterDelete.body.labels as unknown[]).length).toBe(0);

    // Tạo tối đa 30 nhãn
    for (let i = 1; i <= 30; i++) {
      const r = await send(s.owner, 'POST', '/api/workspace/labels', { name: `Nhãn ${i} ${uniqueName('l')}` }, s.ws);
      expect(r.status).toBe(201);
    }
    expect((await send(s.owner, 'POST', '/api/workspace/labels', { name: 'Nhãn thứ 31' }, s.ws)).status).toBe(400);
  });

  it('R5 & R6: manages care notes (permissions, newest first) and deletes contact with notes', async () => {
    const s = await makeScenario();
    const contact = await sendJson(s.owner, 'POST', '/api/workspace/contacts', { name: 'Khách chăm sóc' }, s.ws);
    const cid = contact.body.id;

    // member thêm ghi chú cho khách của owner -> 201
    const n1 = await sendJson(s.member, 'POST', `/api/workspace/contacts/${cid}/notes`, {
      type: 'call',
      content: 'Gọi lần 1',
      notedAt: '2026-12-01T08:00:00Z',
    }, s.ws);
    expect(n1.status).toBe(201);

    const n2 = await sendJson(s.owner, 'POST', `/api/workspace/contacts/${cid}/notes`, {
      type: 'meeting',
      content: 'Gặp lần 2',
      notedAt: '2026-12-02T08:00:00Z',
    }, s.ws);
    expect(n2.status).toBe(201);

    // member sửa/xoá ghi chú của owner -> 403; sửa ghi chú của mình -> 200
    expect((await send(s.member, 'PATCH', `/api/workspace/contacts/${cid}/notes/${n2.body.id}`, { content: 'Sửa' }, s.ws)).status).toBe(403);
    expect((await send(s.member, 'DELETE', `/api/workspace/contacts/${cid}/notes/${n2.body.id}`, undefined, s.ws)).status).toBe(403);
    expect((await send(s.member, 'PATCH', `/api/workspace/contacts/${cid}/notes/${n1.body.id}`, { content: 'Gọi lần 1 (đã sửa)' }, s.ws)).status).toBe(200);

    // Danh sách trả về mới nhất trước
    const notesRes = await sendJson(s.member, 'GET', `/api/workspace/contacts/${cid}/notes`, undefined, s.ws);
    expect(notesRes.status).toBe(200);
    expect(notesRes.body.items[0].id).toBe(n2.body.id);
    expect(notesRes.body.items[1].id).toBe(n1.body.id);

    // Xoá khách -> 200 và xoá kèm ghi chú
    expect((await send(s.owner, 'DELETE', `/api/workspace/contacts/${cid}`, undefined, s.ws)).status).toBe(200);
    expect((await send(s.owner, 'GET', `/api/workspace/contacts/${cid}`, undefined, s.ws)).status).toBe(404);
  });

  it('R7: keeps contact and returns ownerLeft: true when owner leaves workspace', async () => {
    const s = await makeScenario();
    const memberId = await getUserId(s.member);
    const contact = await sendJson(s.member, 'POST', '/api/workspace/contacts', { name: 'Khách của người rời' }, s.ws);
    expect(contact.status).toBe(201);

    // member rời nhóm
    expect((await send(s.owner, 'DELETE', `/api/workspace/members/${memberId}`, undefined, s.ws)).status).toBe(200);

    const detail = await sendJson(s.owner, 'GET', `/api/workspace/contacts/${contact.body.id}`, undefined, s.ws);
    expect(detail.status).toBe(200);
    expect(detail.body.ownerLeft).toBe(true);
  });
});
