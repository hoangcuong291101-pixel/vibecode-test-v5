import { describe, expect, it } from 'vitest';
import { createHrScenario, send, sendJson } from "../../../core/tests/support/hr-helpers";

describe('recruiting reports, search, and candidate CSV export', () => {
  it('R4 returns overview report, quick search results, and exports candidates CSV', async () => {
    const s = await createHrScenario();
    const depts = await sendJson(s.owner, 'GET', '/api/departments', undefined, s.ws);
    const deptId = depts.body.items[0].id;
    const members = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const recId = members.body.items.find((m) => m.username === s.recruiter)!.userId as number;

    const jobRes = await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'Nhân viên kinh doanh',
        departmentId: deptId,
        location: 'Hà Nội',
        employmentType: 'full_time',
        headcount: 1,
        ownerId: recId,
        description: 'Bán hàng.',
        status: 'open',
      },
      s.ws,
    );
    const jobId = jobRes.body.id;

    await sendJson(
      s.recruiter,
      'POST',
      '/api/candidates',
      { fullName: 'Vũ Hoàng Nam', email: 'nam@example.com', jobId, source: 'referral' },
      s.ws,
    );

    const ov = await sendJson(s.recruiter, 'GET', '/api/reports/overview', undefined, s.ws);
    expect(ov.status).toBe(200);
    expect(ov.body.openJobsCount).toBe(1);

    const search = await sendJson(s.recruiter, 'GET', '/api/search?q=Nam', undefined, s.ws);
    expect(search.status).toBe(200);
    expect((search.body.candidates as unknown[]).length).toBe(1);

    const candCsv = await send(s.recruiter, 'GET', '/api/exports/candidates.csv', undefined, s.ws);
    expect(candCsv.status).toBe(200);
    expect(await candCsv.text()).toContain('Vũ Hoàng Nam');
  });
});
