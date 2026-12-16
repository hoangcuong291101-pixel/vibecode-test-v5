import { describe, expect, it } from 'vitest';
import { callApiAnonymous } from "../../../core/tests/support/helpers";
import { createHrScenario, sendJson } from "../../../core/tests/support/hr-helpers";

describe('be1: jobs CRUD, visibility, and public careers apply', () => {
  it('R1 creates, publishes, filters by interviewer, and accepts public CV upload', async () => {
    const s = await createHrScenario();
    const depts = await sendJson(s.owner, 'GET', '/api/departments', undefined, s.ws);
    const deptId = depts.body.items[0].id;
    const members = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const recId = members.body.items.find((m) => m.username === s.recruiter)!.userId as number;
    const intId = members.body.items.find((m) => m.username === s.interviewer)!.userId as number;

    // Recruiter creates a draft job with interviewer in hiring team
    const created = await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'Nhân viên kinh doanh',
        departmentId: deptId,
        location: 'Hà Nội',
        employmentType: 'full_time',
        headcount: 2,
        salaryMin: 10000000,
        salaryMax: 15000000,
        salaryVisible: true,
        ownerId: recId,
        description: 'Tư vấn khách hàng doanh nghiệp.',
        memberIds: [intId],
        status: 'draft',
      },
      s.ws,
    );
    expect(created.status).toBe(201);
    const jobId = created.body.id;

    // Create a second job WITHOUT interviewer
    const otherJob = await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'Kế toán tổng hợp',
        departmentId: deptId,
        location: 'Hà Nội',
        employmentType: 'full_time',
        headcount: 1,
        ownerId: recId,
        description: 'Kế toán.',
        status: 'open',
      },
      s.ws,
    );
    expect(otherJob.status).toBe(201);

    // Interviewer sees only jobId, gets 404 on otherJob
    const intJobs = await sendJson(s.interviewer, 'GET', '/api/jobs', undefined, s.ws);
    expect(intJobs.body.items.map((j) => j.id)).toEqual([jobId]);
    expect((await sendJson(s.interviewer, 'GET', `/api/jobs/${otherJob.body.id}`, undefined, s.ws)).status).toBe(404);
    expect((await sendJson(s.interviewer, 'POST', `/api/jobs/${jobId}/status`, { status: 'open' }, s.ws)).status).toBe(403);

    // Publish first job
    expect((await sendJson(s.recruiter, 'POST', `/api/jobs/${jobId}/status`, { status: 'open' }, s.ws)).status).toBe(200);

    // Check public careers page
    const settings = await sendJson(s.owner, 'GET', '/api/settings', undefined, s.ws);
    const slug = settings.body.careersSlug as string;
    const careersRes = await callApiAnonymous(`/api/public/careers/${slug}`);
    expect(careersRes.status).toBe(200);
    const careersBody = (await careersRes.json()) as { items: { id: number }[] };
    expect(careersBody.items.length).toBe(2);

    // Public apply with invalid PNG disguised as PDF -> 400
    const badForm = new FormData();
    badForm.set('fullName', 'Trần Thu Hà');
    badForm.set('email', 'ha@example.com');
    badForm.set('phone', '0912345678');
    badForm.set('consent', 'true');
    badForm.set('file', new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a])], 'fake.pdf', { type: 'application/pdf' }));
    const badApply = await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: badForm });
    expect(badApply.status).toBe(400);

    // Public apply with valid PDF -> 201
    const goodForm = new FormData();
    goodForm.set('fullName', 'Trần Thu Hà');
    goodForm.set('email', 'ha@example.com');
    goodForm.set('phone', '0912345678');
    goodForm.set('source', 'facebook');
    goodForm.set('consent', 'true');
    goodForm.set('file', new File([new TextEncoder().encode('%PDF-1.4\n%%EOF\n')], 'TranThuHa-CV.pdf', { type: 'application/pdf' }));
    const goodApply = await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: goodForm });
    expect(goodApply.status).toBe(201);

    // Cannot delete job that has applications -> 409
    expect((await sendJson(s.recruiter, 'DELETE', `/api/jobs/${jobId}`, undefined, s.ws)).status).toBe(409);
  });

  it('supports PATCH job, PUT job members, GET public job detail, validation, DOC/DOCX, honeypot, and rate limit', async () => {
    const s = await createHrScenario();
    const depts = await sendJson(s.owner, 'GET', '/api/departments', undefined, s.ws);
    const deptId = depts.body.items[0].id;
    const members = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const recId = members.body.items.find((m) => m.username === s.recruiter)!.userId as number;
    const intId = members.body.items.find((m) => m.username === s.interviewer)!.userId as number;

    // salaryMax < salaryMin -> 400
    expect(
      (
        await sendJson(
          s.recruiter,
          'POST',
          '/api/jobs',
          {
            title: 'Bad Salary',
            departmentId: deptId,
            location: 'HN',
            employmentType: 'full_time',
            headcount: 1,
            salaryMin: 20000000,
            salaryMax: 10000000,
            ownerId: recId,
            description: 'Desc',
          },
          s.ws,
        )
      ).status,
    ).toBe(400);

    const created = await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'Product Designer',
        departmentId: deptId,
        location: 'TP.HCM',
        employmentType: 'full_time',
        headcount: 1,
        ownerId: recId,
        description: 'Thiết kế UI/UX.',
        status: 'open',
      },
      s.ws,
    );
    const jobId = created.body.id;

    // PATCH /api/jobs/:id & PUT /api/jobs/:id/members
    const patched = await sendJson(
      s.recruiter,
      'PATCH',
      `/api/jobs/${jobId}`,
      {
        title: 'Senior Product Designer',
        departmentId: deptId,
        location: 'TP.HCM',
        employmentType: 'full_time',
        headcount: 2,
        ownerId: recId,
        description: 'Thiết kế hệ thống.',
      },
      s.ws,
    );
    expect(patched.status).toBe(200);
    expect(patched.body.title).toBe('Senior Product Designer');

    expect((await sendJson(s.recruiter, 'PUT', `/api/jobs/${jobId}/members`, { userIds: [intId] }, s.ws)).status).toBe(200);
    expect((await sendJson(s.interviewer, 'GET', `/api/jobs/${jobId}`, undefined, s.ws)).status).toBe(200);

    const settings = await sendJson(s.owner, 'GET', '/api/settings', undefined, s.ws);
    const slug = settings.body.careersSlug as string;

    // GET /api/public/careers/:slug/jobs/:jobId
    const pubDetail = await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}`);
    expect(pubDetail.status).toBe(200);
    expect(((await pubDetail.json()) as { job: { isAccepting: boolean } }).job.isAccepting).toBe(true);

    // Missing consent -> 400
    const noConsent = new FormData();
    noConsent.set('fullName', 'Nguyễn A');
    noConsent.set('email', 'a@example.com');
    noConsent.set('phone', '0901234567');
    noConsent.set('consent', 'false');
    noConsent.set('file', new File([new TextEncoder().encode('%PDF-1.4\n%%EOF\n')], 'cv.pdf', { type: 'application/pdf' }));
    expect((await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: noConsent })).status).toBe(400);

    // File > 5MB -> 413
    const bigFile = new FormData();
    bigFile.set('fullName', 'Nguyễn A');
    bigFile.set('email', 'big@example.com');
    bigFile.set('phone', '0901234567');
    bigFile.set('consent', 'true');
    const bigBytes = new Uint8Array(5 * 1024 * 1024 + 10);
    bigBytes.set(new TextEncoder().encode('%PDF-1.4'));
    bigFile.set('file', new File([bigBytes], 'big.pdf', { type: 'application/pdf' }));
    expect((await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: bigFile })).status).toBe(413);

    // Honeypot filled -> 200 { ok: true } without saving
    const honey = new FormData();
    honey.set('fullName', 'Bot');
    honey.set('email', 'bot@example.com');
    honey.set('phone', '0900000000');
    honey.set('consent', 'true');
    honey.set('website', 'https://spam.example.com');
    honey.set('file', new File([new TextEncoder().encode('%PDF-1.4\n%%EOF\n')], 'bot.pdf', { type: 'application/pdf' }));
    const honeyRes = await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: honey });
    expect(honeyRes.status).toBe(201);
    expect(await honeyRes.json()).toEqual({ ok: true });

    // DOC and DOCX accepted (201)
    const docForm = new FormData();
    docForm.set('fullName', 'Ứng viên DOC');
    docForm.set('email', 'doc@example.com');
    docForm.set('phone', '0901111111');
    docForm.set('consent', 'true');
    docForm.set('file', new File([new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1])], 'cv.doc', { type: 'application/msword' }));
    expect((await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: docForm })).status).toBe(201);

    const docxForm = new FormData();
    docxForm.set('fullName', 'Ứng viên DOCX');
    docxForm.set('email', 'docx@example.com');
    docxForm.set('phone', '0902222222');
    docxForm.set('consent', 'true');
    docxForm.set(
      'file',
      new File([new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00])], 'cv.docx', {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
    );
    expect((await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: docxForm })).status).toBe(201);

    // Rate limit 5 submissions / 10 mins -> 6th returns 429
    for (let i = 3; i <= 5; i++) {
      const f = new FormData();
      f.set('fullName', `User ${i}`);
      f.set('email', `u${i}@example.com`);
      f.set('phone', `090333333${i}`);
      f.set('consent', 'true');
      f.set('file', new File([new TextEncoder().encode('%PDF-1.4\n%%EOF\n')], `u${i}.pdf`, { type: 'application/pdf' }));
      expect((await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: f })).status).toBe(201);
    }
    const f6 = new FormData();
    f6.set('fullName', 'User 6');
    f6.set('email', 'u6@example.com');
    f6.set('phone', '0903333336');
    f6.set('consent', 'true');
    f6.set('file', new File([new TextEncoder().encode('%PDF-1.4\n%%EOF\n')], 'u6.pdf', { type: 'application/pdf' }));
    expect((await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: f6 })).status).toBe(429);

    // Paused / closed / past deadline jobs reject public apply with 400
    await sendJson(s.recruiter, 'POST', `/api/jobs/${jobId}/status`, { status: 'paused' }, s.ws);
    const pausedDetail = await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}`);
    expect(((await pausedDetail.json()) as { job: { isAccepting: boolean } }).job.isAccepting).toBe(false);
    expect((await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: f6 })).status).toBe(400);

    await sendJson(s.recruiter, 'POST', `/api/jobs/${jobId}/status`, { status: 'closed' }, s.ws);
    expect((await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: f6 })).status).toBe(400);

    // Past deadline on open job -> 400
    await sendJson(s.recruiter, 'POST', `/api/jobs/${jobId}/status`, { status: 'open' }, s.ws);
    const pastDeadlineRes = await sendJson(
      s.recruiter,
      'PATCH',
      `/api/jobs/${jobId}`,
      {
        title: 'Senior Product Designer',
        departmentId: deptId,
        location: 'TP.HCM',
        employmentType: 'full_time',
        headcount: 2,
        ownerId: recId,
        description: 'Thiết kế hệ thống.',
        deadline: '2020-01-01',
      },
      s.ws,
    );
    expect(pastDeadlineRes.status).toBe(400);
  });
});
