import { describe, expect, it } from 'vitest';
import { callApiAnonymous } from '../../../core/tests/support/helpers';
import { createHrScenario, sendJson } from '../../../core/tests/support/hr-helpers';

describe('wiring: recruiting -> interviews -> employees', () => {
  it('connects public application -> interview & scorecard -> hired -> convert to employee with CV', async () => {
    const s = await createHrScenario();
    const settings = await sendJson(s.owner, 'GET', '/api/settings', undefined, s.ws);
    const slug = settings.body.careersSlug as string;

    const depts = await sendJson(s.owner, 'GET', '/api/departments', undefined, s.ws);
    const deptId = depts.body.items[0].id as number;
    const members = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const recId = members.body.items.find((m) => m.username === s.recruiter)!.userId as number;
    const intId = members.body.items.find((m) => m.username === s.interviewer)!.userId as number;

    // 1. Recruiting: create and publish job
    const jobRes = await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'Chuyên viên Nhân sự',
        departmentId: deptId,
        location: 'Hà Nội',
        employmentType: 'full_time',
        headcount: 1,
        ownerId: recId,
        description: 'Tuyển dụng.',
        status: 'open',
      },
      s.ws,
    );
    expect(jobRes.status).toBe(201);
    const jobId = jobRes.body.id as number;

    // 2. Recruiting: public apply with PDF CV
    const form = new FormData();
    form.set('fullName', 'Nguyễn Minh Anh');
    form.set('email', 'minhanh@example.com');
    form.set('phone', '0912345678');
    form.set('source', 'careers_page');
    form.set('consent', 'true');
    form.set('file', new File([new TextEncoder().encode('%PDF-1.4\n%%EOF\n')], 'minhanh-cv.pdf', { type: 'application/pdf' }));
    const applyRes = await callApiAnonymous(`/api/public/careers/${slug}/jobs/${jobId}/apply`, { method: 'POST', body: form });
    expect(applyRes.status).toBe(201);

    const list = await sendJson(s.recruiter, 'GET', `/api/applications?jobId=${jobId}`, undefined, s.ws);
    const apps = list.body.items as Array<{ id: number; candidateId: number; stageKey: string }>;
    expect(apps.length).toBe(1);
    const { id: appId, candidateId } = apps[0];

    // 3. Interviews: schedule interview -> auto-moves application to 'interview' stage
    const ivRes = await sendJson(
      s.recruiter,
      'POST',
      '/api/interviews',
      {
        applicationId: appId,
        title: 'Phỏng vấn vòng 1',
        date: '2026-12-20',
        startTime: '10:00',
        durationMinutes: 60,
        format: 'video',
        locationOrLink: 'https://meet.example.com/hr',
        interviewerIds: [intId],
      },
      s.ws,
    );
    expect(ivRes.status).toBe(201);
    const ivId = ivRes.body.id as number;

    const jobDetail = await sendJson(s.recruiter, 'GET', `/api/jobs/${jobId}`, undefined, s.ws);
    const criteria = jobDetail.body.criteria as Array<{ id: number }>;
    const scRes = await sendJson(
      s.interviewer,
      'PUT',
      `/api/interviews/${ivId}/scorecard`,
      {
        recommendation: 'pass',
        overallComment: 'Rất phù hợp',
        ratings: criteria.map((c) => ({ criterionId: c.id, score: 5 })),
      },
      s.ws,
    );
    expect(scRes.status).toBe(200);

    // 4. Recruiting -> Employees: move to hired & convert with copyCv: true
    await sendJson(s.recruiter, 'POST', `/api/applications/${appId}/move`, { stage: 'hired', index: 0 }, s.ws);
    const convRes = await sendJson(
      s.recruiter,
      'POST',
      `/api/applications/${appId}/convert`,
      { departmentId: deptId, title: 'Chuyên viên Nhân sự', startDate: '2026-12-25', copyCv: true },
      s.ws,
    );
    expect(convRes.status).toBe(201);

    const empDetail = await sendJson(s.admin, 'GET', `/api/employees/${convRes.body.employeeId}`, undefined, s.ws);
    expect(empDetail.status).toBe(200);
    expect(empDetail.body.fullName).toBe('Nguyễn Minh Anh');
    expect((empDetail.body.files as unknown[]).length).toBe(1);

    const candDetail = await sendJson(s.recruiter, 'GET', `/api/candidates/${candidateId}`, undefined, s.ws);
    expect(candDetail.status).toBe(200);
  });
});
