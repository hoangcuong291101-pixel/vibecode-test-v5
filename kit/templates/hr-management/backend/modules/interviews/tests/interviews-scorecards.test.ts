import { describe, expect, it } from 'vitest';
import { createHrScenario, sendJson } from "../../../core/tests/support/hr-helpers";

describe('be3: interviews, scorecards, and tasks', () => {
  it('R1 schedules interview, auto-moves stage, creates scorecard task, and hides others scorecards until submitted', async () => {
    const s = await createHrScenario();
    const depts = await sendJson(s.owner, 'GET', '/api/departments', undefined, s.ws);
    const members = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const recId = members.body.items.find((m) => m.username === s.recruiter)!.userId as number;
    const intId = members.body.items.find((m) => m.username === s.interviewer)!.userId as number;

    const jobRes = await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'Lập trình viên',
        departmentId: depts.body.items[0].id,
        location: 'Hà Nội',
        employmentType: 'full_time',
        headcount: 1,
        ownerId: recId,
        description: 'Code.',
        status: 'open',
      },
      s.ws,
    );
    const job = jobRes.body as unknown as { id: number; criteria: { id: number }[] };

    const cand = await sendJson(
      s.recruiter,
      'POST',
      '/api/candidates',
      { fullName: 'Trần Thu Hà', email: 'ha@example.com', jobId: job.id, source: 'linkedin' },
      s.ws,
    );
    const appId = cand.body.applicationId as number;
    const candId = cand.body.candidateId as number;

    // Schedule interview for recruiter + interviewer
    const iv = await sendJson(
      s.recruiter,
      'POST',
      '/api/interviews',
      {
        applicationId: appId,
        title: 'Phỏng vấn vòng 1',
        date: '2026-12-15',
        startTime: '09:00',
        durationMinutes: 60,
        format: 'video',
        locationOrLink: 'https://meet.google.com/abc',
        interviewerIds: [recId, intId],
      },
      s.ws,
    );
    expect(iv.status).toBe(201);
    const interviewId = iv.body.id;

    // Candidate stage auto-moved to interview
    const detail = await sendJson(s.recruiter, 'GET', `/api/candidates/${candId}`, undefined, s.ws);
    expect((detail.body.applications as { stageKey: string }[])[0].stageKey).toBe('interview');

    // Recruiter submits scorecard first
    const ratings = job.criteria.map((c) => ({ criterionId: c.id, score: 4 }));
    expect(
      (
        await sendJson(
          s.recruiter,
          'PUT',
          `/api/interviews/${interviewId}/scorecard`,
          { recommendation: 'pass', overallComment: 'Tốt', ratings },
          s.ws,
        )
      ).status,
    ).toBe(200);

    // Interviewer sees 0 scorecards and hiddenCount = 1 before submitting
    const beforeSubmit = await sendJson(s.interviewer, 'GET', `/api/candidates/${candId}/scorecards`, undefined, s.ws);
    const ivItemBefore = (beforeSubmit.body.items as unknown as { hiddenCount: number; scorecards: unknown[] }[])[0];
    expect(ivItemBefore.scorecards.length).toBe(0);
    expect(ivItemBefore.hiddenCount).toBe(1);

    // Interviewer submits scorecard -> task auto-done, both scorecards revealed
    expect(
      (
        await sendJson(
          s.interviewer,
          'PUT',
          `/api/interviews/${interviewId}/scorecard`,
          { recommendation: 'pass', ratings },
          s.ws,
        )
      ).status,
    ).toBe(200);

    const afterSubmit = await sendJson(s.interviewer, 'GET', `/api/candidates/${candId}/scorecards`, undefined, s.ws);
    const ivItemAfter = (afterSubmit.body.items as unknown as { hiddenCount: number; scorecards: unknown[] }[])[0];
    expect(ivItemAfter.scorecards.length).toBe(2);
    expect(ivItemAfter.hiddenCount).toBe(0);

    const myTasks = await sendJson(s.interviewer, 'GET', '/api/my-tasks', undefined, s.ws);
    expect(myTasks.body.items.length).toBe(0);

    // GET /api/interviews, PATCH /api/interviews/:id, POST /api/interviews/:id/cancel
    const ivList = await sendJson(s.recruiter, 'GET', '/api/interviews', undefined, s.ws);
    expect(ivList.status).toBe(200);
    expect(ivList.body.items.length).toBe(1);

    // Unassigned member (owner not in interviewerIds) gets 403 submitting scorecard
    expect(
      (
        await sendJson(
          s.owner,
          'PUT',
          `/api/interviews/${interviewId}/scorecard`,
          { recommendation: 'pass', ratings },
          s.ws,
        )
      ).status,
    ).toBe(403);

    const patchedIv = await sendJson(
      s.recruiter,
      'PATCH',
      `/api/interviews/${interviewId}`,
      {
        title: 'Phỏng vấn vòng 1 (cập nhật)',
        date: '2026-12-16',
        startTime: '10:00',
        durationMinutes: 45,
        format: 'in_person',
        locationOrLink: 'Phòng họp A',
        interviewerIds: [recId, intId],
      },
      s.ws,
    );
    expect(patchedIv.status).toBe(200);

    expect((await sendJson(s.recruiter, 'POST', `/api/interviews/${interviewId}/cancel`, undefined, s.ws)).status).toBe(200);

    // Tasks CRUD: POST /api/tasks, GET /api/candidates/:id/tasks, PATCH /api/tasks/:id, DELETE /api/tasks/:id
    const task = await sendJson(
      s.recruiter,
      'POST',
      '/api/tasks',
      { title: 'Kiểm tra tham chiếu', candidateId: candId, assigneeId: recId, dueDate: '2026-12-20' },
      s.ws,
    );
    expect(task.status).toBe(201);
    const taskId = task.body.id;

    const candTasks = await sendJson(s.recruiter, 'GET', `/api/candidates/${candId}/tasks`, undefined, s.ws);
    expect(candTasks.status).toBe(200);
    expect(candTasks.body.items.length).toBe(1);

    expect((await sendJson(s.recruiter, 'PATCH', `/api/tasks/${taskId}`, { done: true }, s.ws)).status).toBe(200);
    expect((await sendJson(s.recruiter, 'DELETE', `/api/tasks/${taskId}`, undefined, s.ws)).status).toBe(200);
  });
});
