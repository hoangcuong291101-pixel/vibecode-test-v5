import { describe, expect, it } from 'vitest';
import { makeScenario, send, sendJson } from '../../../core/tests/support/team-helpers';
import { expectError } from '../../../core/tests/support/example-helpers';

async function getUserId(name: string): Promise<number> {
  const res = await sendJson(name, 'GET', '/api/auth/me');
  return res.body.user.id;
}

describe('deals module routes', () => {
  it('R1: validates deal fields, workspace contactId/ownerId and defaults ownerId', async () => {
    const s = await makeScenario();
    const memberId = await getUserId(s.member);
    const contact = await sendJson(s.member, 'POST', '/api/workspace/contacts', { name: 'Khách Deal' }, s.ws);
    const cid = contact.body.id;

    // Khách ngoài nhóm -> 400
    const s2 = await makeScenario();
    const foreignContact = await sendJson(s2.owner, 'POST', '/api/workspace/contacts', { name: 'Khách ngoài' }, s2.ws);
    await expectError(s.member, 'POST', '/api/workspace/deals', { contactId: foreignContact.body.id, title: 'Deal 1', value: 1000 }, 400, 'Không tìm thấy khách hàng trong nhóm.', s.ws);
    await expectError(s.member, 'POST', '/api/workspace/deals', { contactId: cid, title: '   ', value: 1000 }, 400, 'Tên cơ hội không được để trống.', s.ws);
    await expectError(s.member, 'POST', '/api/workspace/deals', { contactId: cid, title: 'Deal', value: -5 }, 400, 'Giá trị cơ hội phải lớn hơn hoặc bằng 0.', s.ws);

    const created = await sendJson(s.member, 'POST', '/api/workspace/deals', {
      contactId: cid,
      title: 'Hợp đồng phần mềm',
      value: 25000000,
      expectedCloseDate: '2026-12-30',
      note: 'Ưu tiên cao',
    }, s.ws);
    expect(created.status).toBe(201);
    expect(created.body).toMatchObject({
      title: 'Hợp đồng phần mềm',
      value: 25000000,
      ownerId: memberId,
      closedAt: null,
    });
  });

  it('R2: enforces member vs manager/owner permissions on update, move, delete and ownerId change', async () => {
    const s = await makeScenario();
    const memberId = await getUserId(s.member);
    const ownerId = await getUserId(s.owner);
    const contact = await sendJson(s.owner, 'POST', '/api/workspace/contacts', { name: 'Khách A' }, s.ws);
    const dealOwner = await sendJson(s.owner, 'POST', '/api/workspace/deals', { contactId: contact.body.id, title: 'Deal Owner', value: 1000000 }, s.ws);
    const dealMember = await sendJson(s.member, 'POST', '/api/workspace/deals', { contactId: contact.body.id, title: 'Deal Member', value: 2000000 }, s.ws);

    const board = await sendJson(s.member, 'GET', '/api/workspace/deals/board', undefined, s.ws);
    const secondStageId = (board.body.columns as Array<{ id: number }>)[1].id;

    // member xem được deal owner, nhưng không sửa/kéo/xoá được
    expect((await send(s.member, 'GET', `/api/workspace/deals/${dealOwner.body.id}`, undefined, s.ws)).status).toBe(200);
    expect((await send(s.member, 'PATCH', `/api/workspace/deals/${dealOwner.body.id}`, { title: 'Hack' }, s.ws)).status).toBe(403);
    expect((await send(s.member, 'POST', `/api/workspace/deals/${dealOwner.body.id}/move`, { stageId: secondStageId, position: 0 }, s.ws)).status).toBe(403);
    expect((await send(s.member, 'DELETE', `/api/workspace/deals/${dealOwner.body.id}`, undefined, s.ws)).status).toBe(403);

    // member không đổi được ownerId deal của mình
    expect((await send(s.member, 'PATCH', `/api/workspace/deals/${dealMember.body.id}`, { ownerId }, s.ws)).status).toBe(403);

    // manager đổi ownerId deal của owner sang member
    const reassigned = await sendJson(s.manager, 'PATCH', `/api/workspace/deals/${dealOwner.body.id}`, { ownerId: memberId }, s.ws);
    expect(reassigned.status).toBe(200);
    expect(reassigned.body.ownerId).toBe(memberId);
  });

  it('R3: initializes 6 default stages and enforces stage management rules', async () => {
    const s = await makeScenario();
    const stagesRes = await sendJson(s.member, 'GET', '/api/workspace/deal-stages', undefined, s.ws);
    expect(stagesRes.status).toBe(200);
    const stages = stagesRes.body.items as unknown as Array<{ id: number; name: string; kind: string }>;
    expect(stages).toHaveLength(6);
    expect(stages.filter((x) => x.kind === 'open')).toHaveLength(4);
    expect(stages.some((x) => x.kind === 'won')).toBe(true);
    expect(stages.some((x) => x.kind === 'lost')).toBe(true);

    // member không sửa/thêm/xoá/xếp giai đoạn -> 403
    expect((await send(s.member, 'POST', '/api/workspace/deal-stages', { name: 'Mới 2' }, s.ws)).status).toBe(403);

    // manager đổi tên và xếp lại giai đoạn mở -> 200
    expect((await sendJson(s.manager, 'PATCH', `/api/workspace/deal-stages/${stages[0].id}`, { name: 'Tiếp nhận' }, s.ws)).status).toBe(200);
    const openIds = stages.filter((x) => x.kind === 'open').map((x) => x.id).reverse();
    expect((await sendJson(s.manager, 'PUT', '/api/workspace/deal-stages/reorder', { stageIds: openIds }, s.ws)).status).toBe(200);

    const wonStage = stages.find((x) => x.kind === 'won')!;
    // Không xoá được won/lost -> 400
    expect((await send(s.owner, 'DELETE', `/api/workspace/deal-stages/${wonStage.id}`, undefined, s.ws)).status).toBe(400);

    // Xoá giai đoạn còn cơ hội -> 409
    const contact = await sendJson(s.owner, 'POST', '/api/workspace/contacts', { name: 'Khách Stage' }, s.ws);
    const firstStage = stages[0];
    await sendJson(s.owner, 'POST', '/api/workspace/deals', { contactId: contact.body.id, title: 'Deal Stage', stageId: firstStage.id }, s.ws);
    expect((await send(s.owner, 'DELETE', `/api/workspace/deal-stages/${firstStage.id}`, undefined, s.ws)).status).toBe(409);

    // Thêm tối đa 10 giai đoạn mở (đã có 4, thêm 6 nữa = 10, cái thứ 11 -> 400)
    for (let i = 1; i <= 6; i++) {
      expect((await send(s.manager, 'POST', '/api/workspace/deal-stages', { name: `Mở ${i}` }, s.ws)).status).toBe(201);
    }
    expect((await send(s.manager, 'POST', '/api/workspace/deal-stages', { name: 'Mở 11' }, s.ws)).status).toBe(400);
  });

  it('R4 & R5: moves deals across stages (updates closedAt) and filters board totals', async () => {
    const s = await makeScenario();
    const memberId = await getUserId(s.member);
    const c1 = await sendJson(s.owner, 'POST', '/api/workspace/contacts', { name: 'Nguyễn Văn Hùng' }, s.ws);
    const d1 = await sendJson(s.member, 'POST', '/api/workspace/deals', { contactId: c1.body.id, title: 'Gói Pro', value: 12000000 }, s.ws);
    const d2 = await sendJson(s.owner, 'POST', '/api/workspace/deals', { contactId: c1.body.id, title: 'Gói Basic', value: 5000000 }, s.ws);

    const board1 = await sendJson(s.member, 'GET', '/api/workspace/deals/board', undefined, s.ws);
    const cols1 = board1.body.columns as Array<{ id: number; kind: string; count: number; totalValue: number }>;
    expect(cols1[0].count).toBe(2);
    expect(cols1[0].totalValue).toBe(17000000);

    const wonCol = cols1.find((c) => c.kind === 'won')!;
    const openCol2 = cols1[1];

    // Kéo d1 vào won -> có closedAt
    const movedWon = await sendJson(s.member, 'POST', `/api/workspace/deals/${d1.body.id}/move`, { stageId: wonCol.id, position: 0 }, s.ws);
    expect(movedWon.status).toBe(200);
    expect(movedWon.body.closedAt).toBeTruthy();

    // Kéo d1 ra lại open -> xoá closedAt
    const movedOpen = await sendJson(s.member, 'POST', `/api/workspace/deals/${d1.body.id}/move`, { stageId: openCol2.id, position: 0 }, s.ws);
    expect(movedOpen.status).toBe(200);
    expect(movedOpen.body.closedAt).toBeNull();

    // Lọc theo ownerId và q không dấu theo tên khách
    const filtered = await sendJson(s.member, 'GET', `/api/workspace/deals/board?ownerId=${memberId}&q=van%20hung`, undefined, s.ws);
    const fCols = filtered.body.columns as Array<{ id: number; count: number; totalValue: number }>;
    const fCol2 = fCols.find((c) => c.id === openCol2.id)!;
    expect(fCol2.count).toBe(1);
    expect(fCol2.totalValue).toBe(12000000);
    expect(d2.status).toBe(201);
  });

  it('R6 & contacts R6: manages deal comments and blocks deleting contact with open deal', async () => {
    const s = await makeScenario();
    const contact = await sendJson(s.owner, 'POST', '/api/workspace/contacts', { name: 'Khách Comment' }, s.ws);
    const deal = await sendJson(s.owner, 'POST', '/api/workspace/deals', { contactId: contact.body.id, title: 'Deal Cmt', value: 3000000 }, s.ws);

    // Không xoá được khách còn cơ hội open -> 409
    expect((await send(s.owner, 'DELETE', `/api/workspace/contacts/${contact.body.id}`, undefined, s.ws)).status).toBe(409);

    // member bình luận trên deal của owner -> 201
    const cmt = await sendJson(s.member, 'POST', `/api/workspace/deals/${deal.body.id}/comments`, { content: 'Đã gửi báo giá' }, s.ws);
    expect(cmt.status).toBe(201);
    expect((await sendJson(s.member, 'GET', `/api/workspace/deals/${deal.body.id}/comments`, undefined, s.ws)).body.items).toHaveLength(1);
    expect((await sendJson(s.member, 'GET', `/api/workspace/contacts/${contact.body.id}/deals`, undefined, s.ws)).body.items).toHaveLength(1);
    const cmtOwner = await sendJson(s.owner, 'POST', `/api/workspace/deals/${deal.body.id}/comments`, { content: 'OK duyệt' }, s.ws);

    // member không sửa/xoá bình luận của owner -> 403
    expect((await send(s.member, 'PATCH', `/api/workspace/deals/${deal.body.id}/comments/${cmtOwner.body.id}`, { content: 'Sửa' }, s.ws)).status).toBe(403);
    expect((await send(s.member, 'DELETE', `/api/workspace/deals/${deal.body.id}/comments/${cmtOwner.body.id}`, undefined, s.ws)).status).toBe(403);
    expect((await send(s.member, 'PATCH', `/api/workspace/deals/${deal.body.id}/comments/${cmt.body.id}`, { content: 'Đã gửi báo giá v2' }, s.ws)).status).toBe(200);

    // Đưa deal sang won -> xoá được khách
    const board = await sendJson(s.owner, 'GET', '/api/workspace/deals/board', undefined, s.ws);
    const wonCol = (board.body.columns as Array<{ id: number; kind: string }>).find((c) => c.kind === 'won')!;
    await sendJson(s.owner, 'POST', `/api/workspace/deals/${deal.body.id}/move`, { stageId: wonCol.id, position: 0 }, s.ws);
    expect((await send(s.owner, 'DELETE', `/api/workspace/contacts/${contact.body.id}`, undefined, s.ws)).status).toBe(200);
  });
});
