import { describe, expect, it } from 'vitest';
import { makeScenario, sendJson } from '../../../core/tests/support/team-helpers';

function vnDateOffset(days: number): string {
  return new Date(Date.now() + 7 * 3600_000 + days * 86400_000).toISOString().slice(0, 10);
}

describe('overview module routes', () => {
  it('R1, R2 & R3: aggregates pipeline, won this month, new contacts, top 10 follow-ups, and team vs mine scope', async () => {
    const s = await makeScenario();

    const cOwner = await sendJson(s.owner, 'POST', '/api/workspace/contacts', { name: 'Khách Owner' }, s.ws);
    const cMember = await sendJson(s.member, 'POST', '/api/workspace/contacts', { name: 'Khách Member' }, s.ws);

    const dOwner = await sendJson(s.owner, 'POST', '/api/workspace/deals', {
      contactId: cOwner.body.id,
      title: 'Deal Owner Open',
      value: 10000000,
    }, s.ws);
    const dMemberOpen = await sendJson(s.member, 'POST', '/api/workspace/deals', {
      contactId: cMember.body.id,
      title: 'Deal Member Open',
      value: 20000000,
    }, s.ws);
    const dMemberWon = await sendJson(s.member, 'POST', '/api/workspace/deals', {
      contactId: cMember.body.id,
      title: 'Deal Member Won',
      value: 5000000,
    }, s.ws);

    const board = await sendJson(s.owner, 'GET', '/api/workspace/deals/board', undefined, s.ws);
    const wonCol = (board.body.columns as Array<{ id: number; kind: string }>).find((c) => c.kind === 'won')!;
    await sendJson(s.member, 'POST', `/api/workspace/deals/${dMemberWon.body.id}/move`, { stageId: wonCol.id, position: 0 }, s.ws);

    // Tạo 12 nhắc việc hôm nay + quá hạn cho member -> chỉ trả tối đa 10, quá hạn lên trước
    await sendJson(s.member, 'POST', '/api/workspace/follow-ups', {
      contactId: cMember.body.id,
      title: 'Quá hạn ưu tiên',
      dueDate: vnDateOffset(-1),
    }, s.ws);
    for (let i = 1; i <= 11; i++) {
      await sendJson(s.member, 'POST', '/api/workspace/follow-ups', {
        contactId: cMember.body.id,
        title: `Hôm nay ${i}`,
        dueDate: vnDateOffset(0),
      }, s.ws);
    }

    expect(dOwner.status).toBe(201);
    expect(dMemberOpen.status).toBe(201);

    // scope=team (mặc định)
    const teamRes = await sendJson(s.member, 'GET', '/api/workspace/overview', undefined, s.ws);
    expect(teamRes.status).toBe(200);
    expect(teamRes.body).toMatchObject({
      scope: 'team',
      openCount: 2,
      openValue: 30000000,
      wonCountThisMonth: 1,
      wonValueThisMonth: 5000000,
      newContactsThisMonth: 2,
      totalContacts: 2,
    });
    expect(teamRes.body.stages).toHaveLength(4);
    expect(teamRes.body.followUps).toHaveLength(10);
    expect((teamRes.body.followUps as Array<{ overdue: boolean }>)[0].overdue).toBe(true);

    // scope=mine (member)
    const mineRes = await sendJson(s.member, 'GET', '/api/workspace/overview?scope=mine', undefined, s.ws);
    expect(mineRes.status).toBe(200);
    expect(mineRes.body).toMatchObject({
      scope: 'mine',
      openCount: 1,
      openValue: 20000000,
      wonCountThisMonth: 1,
      wonValueThisMonth: 5000000,
      newContactsThisMonth: 1,
    });
  });
});
