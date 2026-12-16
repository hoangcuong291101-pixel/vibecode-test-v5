import { describe, expect, it } from 'vitest';
import { createHrScenario, sendJson } from "../../../core/tests/support/hr-helpers";

describe('be2: candidates, kanban board, move, reject, restore, activities', () => {
  it('R2 supports adding candidate, moving stages, rejecting, restoring, and role checks', async () => {
    const s = await createHrScenario();
    const depts = await sendJson(s.owner, 'GET', '/api/departments', undefined, s.ws);
    const members = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const recId = members.body.items.find((m) => m.username === s.recruiter)!.userId as number;

    const jobRes = await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'Kế toán viên',
        departmentId: depts.body.items[0].id,
        location: 'Hà Nội',
        employmentType: 'full_time',
        headcount: 1,
        ownerId: recId,
        description: 'Kế toán.',
        status: 'open',
      },
      s.ws,
    );
    const jobId = jobRes.body.id;

    // Create candidate
    const cand = await sendJson(
      s.recruiter,
      'POST',
      '/api/candidates',
      {
        fullName: 'Phạm Quốc Huy',
        email: 'huy@example.com',
        phone: '0987654321',
        jobId,
        source: 'topcv',
      },
      s.ws,
    );
    expect(cand.status).toBe(201);
    const appId = cand.body.applicationId as number;

    // Duplicate email -> 409
    const dup = await sendJson(
      s.recruiter,
      'POST',
      '/api/candidates',
      { fullName: 'Huy Khác', email: 'HUY@example.com', jobId, source: 'other' },
      s.ws,
    );
    expect(dup.status).toBe(409);

    // Move to screening
    const moved = await sendJson(s.recruiter, 'POST', `/api/applications/${appId}/move`, { stage: 'screening', index: 0 }, s.ws);
    expect(moved.status).toBe(200);
    expect(moved.body.toStage).toBe('screening');

    // Interviewer cannot move
    expect((await sendJson(s.interviewer, 'POST', `/api/applications/${appId}/move`, { stage: 'interview', index: 0 }, s.ws)).status).toBe(403);

    // Reject and restore
    const rej = await sendJson(s.recruiter, 'POST', `/api/applications/${appId}/reject`, { reason: 'Chưa đủ kinh nghiệm' }, s.ws);
    expect(rej.status).toBe(200);

    const boardRej = await sendJson(s.recruiter, 'GET', '/api/applications/board?status=rejected', undefined, s.ws);
    expect(boardRej.body.rejectedCount).toBe(1);

    const res = await sendJson(s.recruiter, 'POST', `/api/applications/${appId}/restore`, undefined, s.ws);
    expect(res.status).toBe(200);

    // Activities recorded
    const acts = await sendJson(s.recruiter, 'GET', `/api/candidates/${cand.body.candidateId}/activities`, undefined, s.ws);
    expect(acts.status).toBe(200);
    expect(acts.body.items.length).toBeGreaterThanOrEqual(3);
  });

  it('supports pipeline stage rename, applications list, seen, candidate CRUD/labels/files/activities, and interviewer scoping', async () => {
    const s = await createHrScenario();
    const depts = await sendJson(s.owner, 'GET', '/api/departments', undefined, s.ws);
    const members = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const recId = members.body.items.find((m) => m.username === s.recruiter)!.userId as number;

    const job1 = await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'QA Engineer',
        departmentId: depts.body.items[0].id,
        location: 'HN',
        employmentType: 'full_time',
        headcount: 1,
        ownerId: recId,
        description: 'Test',
        status: 'open',
      },
      s.ws,
    );
    const job2 = await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'DevOps Engineer',
        departmentId: depts.body.items[0].id,
        location: 'HN',
        employmentType: 'full_time',
        headcount: 1,
        ownerId: recId,
        description: 'Ops',
        status: 'open',
      },
      s.ws,
    );

    // Rename pipeline stage (admin ok, recruiter 403)
    expect((await sendJson(s.recruiter, 'PATCH', '/api/pipeline-stages/screening', { label: 'Sơ loại' }, s.ws)).status).toBe(403);
    const renamed = await sendJson(s.admin, 'PATCH', '/api/pipeline-stages/screening', { label: 'Sơ loại' }, s.ws);
    expect(renamed.status).toBe(200);
    expect(renamed.body.label).toBe('Sơ loại');

    const cand = await sendJson(
      s.recruiter,
      'POST',
      '/api/candidates',
      { fullName: 'Nguyễn Thị Mai', email: 'mai@example.com', jobId: job1.body.id, source: 'topcv' },
      s.ws,
    );
    const candId = cand.body.candidateId as number;
    const appId = cand.body.applicationId as number;

    // GET /api/applications & POST /api/applications/:id/seen
    const appsList = await sendJson(s.recruiter, 'GET', '/api/applications', undefined, s.ws);
    expect(appsList.status).toBe(200);
    expect(appsList.body.items.length).toBe(1);
    expect((await sendJson(s.recruiter, 'POST', `/api/applications/${appId}/seen`, undefined, s.ws)).status).toBe(200);

    const stages = await sendJson(s.admin, 'GET', '/api/pipeline-stages', undefined, s.ws);
    expect(stages.status).toBe(200);
    expect(stages.body.items).toEqual(expect.arrayContaining([expect.objectContaining({ key: 'screening', label: 'Sơ loại' })]));

    // PATCH candidate, PUT labels, POST second application, POST activity
    expect(
      (await sendJson(s.recruiter, 'PATCH', `/api/candidates/${candId}`, { fullName: 'Nguyễn Thị Mai Anh', source: 'referral' }, s.ws)).status,
    ).toBe(200);
    const lbl = await sendJson(s.recruiter, 'POST', '/api/labels', { name: 'Senior', color: 'purple' }, s.ws);
    expect((await sendJson(s.recruiter, 'PUT', `/api/candidates/${candId}/labels`, { labelIds: [lbl.body.id] }, s.ws)).status).toBe(200);
    expect((await sendJson(s.recruiter, 'POST', `/api/candidates/${candId}/applications`, { jobId: job2.body.id }, s.ws)).status).toBe(201);
    expect(
      (await sendJson(s.recruiter, 'POST', `/api/candidates/${candId}/activities`, { kind: 'call', content: 'Đã trao đổi qua điện thoại' }, s.ws))
        .status,
    ).toBe(201);

    // Upload CV file for candidate
    const form = new FormData();
    form.set('file', new File([new TextEncoder().encode('%PDF-1.4\n%%EOF\n')], 'mai-cv.pdf', { type: 'application/pdf' }));
    const { callApi } = await import('../../../core/tests/support/auth-helpers');
    const upRes = await callApi(`/api/candidates/${candId}/files`, { method: 'POST', body: form, headers: { 'X-Workspace-Id': String(s.ws) } }, s.recruiter);
    expect(upRes.status).toBe(201);

    // Interviewer not assigned to job1/job2 -> 404 on candidate detail, 403 on PATCH/DELETE candidate
    expect((await sendJson(s.interviewer, 'GET', `/api/candidates/${candId}`, undefined, s.ws)).status).toBe(404);
    expect((await sendJson(s.interviewer, 'PATCH', `/api/candidates/${candId}`, { fullName: 'X', source: 'other' }, s.ws)).status).toBe(403);
    expect((await sendJson(s.interviewer, 'DELETE', `/api/candidates/${candId}`, undefined, s.ws)).status).toBe(403);

    // Recruiter cannot delete candidate -> 403; Admin deletes candidate -> 200
    expect((await sendJson(s.recruiter, 'DELETE', `/api/candidates/${candId}`, undefined, s.ws)).status).toBe(403);
    expect((await sendJson(s.admin, 'DELETE', `/api/candidates/${candId}`, undefined, s.ws)).status).toBe(200);
  });
});
