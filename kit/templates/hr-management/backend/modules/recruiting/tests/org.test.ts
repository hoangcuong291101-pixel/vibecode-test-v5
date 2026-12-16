import { describe, expect, it } from 'vitest';
import { createHrScenario, sendJson } from "../../../core/tests/support/hr-helpers";

describe('be0: workspace defaults, roles, settings, departments, labels, email-templates, invite-codes', () => {
  it('seeds default settings, 3 departments, 4 criteria, and 5 email templates on workspace creation', async () => {
    const s = await createHrScenario();
    const settings = await sendJson(s.owner, 'GET', '/api/settings', undefined, s.ws);
    expect(settings.status).toBe(200);
    expect(settings.body.careersEnabled).toBe(true);

    const depts = await sendJson(s.owner, 'GET', '/api/departments', undefined, s.ws);
    expect(depts.status).toBe(200);
    expect(depts.body.items.length).toBe(3);

    const criteria = await sendJson(s.owner, 'GET', '/api/default-criteria', undefined, s.ws);
    expect(criteria.status).toBe(200);
    expect(criteria.body.items.length).toBe(4);

    const emails = await sendJson(s.owner, 'GET', '/api/email-templates', undefined, s.ws);
    expect(emails.status).toBe(200);
    expect(emails.body.items.length).toBe(5);
  });

  it('R3 enforces role permissions for settings, departments, email templates, and labels', async () => {
    const s = await createHrScenario();

    // Interviewer cannot manage settings, departments, email templates, or labels
    expect((await sendJson(s.interviewer, 'PATCH', '/api/settings', { careersEnabled: false }, s.ws)).status).toBe(403);
    expect((await sendJson(s.interviewer, 'POST', '/api/departments', { name: 'Kho', color: 'gray' }, s.ws)).status).toBe(403);
    expect((await sendJson(s.interviewer, 'GET', '/api/email-templates', undefined, s.ws)).status).toBe(403);
    expect((await sendJson(s.interviewer, 'POST', '/api/labels', { name: 'Gấp', color: 'red' }, s.ws)).status).toBe(403);

    // Recruiter cannot change settings or departments, but can manage email templates and labels
    expect((await sendJson(s.recruiter, 'PATCH', '/api/settings', { careersEnabled: false }, s.ws)).status).toBe(403);
    expect((await sendJson(s.recruiter, 'POST', '/api/departments', { name: 'Kho', color: 'gray' }, s.ws)).status).toBe(403);
    expect((await sendJson(s.recruiter, 'POST', '/api/email-templates', { name: 'Mới', subject: 'Hi', body: 'Hello' }, s.ws)).status).toBe(201);
    expect((await sendJson(s.recruiter, 'POST', '/api/labels', { name: 'Ưu tiên', color: 'red' }, s.ws)).status).toBe(201);

    // Admin can manage settings and departments
    expect((await sendJson(s.admin, 'PATCH', '/api/settings', { careersIntro: 'Chào mừng' }, s.ws)).status).toBe(200);
    const dept = await sendJson(s.admin, 'POST', '/api/departments', { name: 'Pháp chế', color: 'purple' }, s.ws);
    expect(dept.status).toBe(201);
    expect((await sendJson(s.admin, 'DELETE', `/api/departments/${dept.body.id}`, undefined, s.ws)).status).toBe(200);

    // Outsider gets 403 no-workspace
    expect((await sendJson(s.outsider, 'GET', '/api/departments', undefined, s.ws)).status).toBe(403);
  });

  it('supports PUT default-criteria, PATCH department, 409 department in use, PATCH/DELETE email-templates, labels CRUD, recent activities, and duplicate careersSlug', async () => {
    const s = await createHrScenario();

    // PUT /api/default-criteria
    const crit = await sendJson(s.admin, 'PUT', '/api/default-criteria', { items: ['Kỹ năng', 'Thái độ', 'Kinh nghiệm'] }, s.ws);
    expect(crit.status).toBe(200);
    expect(crit.body.items.length).toBe(3);

    // PATCH /api/departments/:id
    const dept = await sendJson(s.admin, 'POST', '/api/departments', { name: 'Vận hành', color: 'green' }, s.ws);
    const deptId = dept.body.id;
    const deptUpd = await sendJson(s.admin, 'PATCH', `/api/departments/${deptId}`, { name: 'Vận hành mới', color: 'blue' }, s.ws);
    expect(deptUpd.status).toBe(200);
    expect(deptUpd.body.name).toBe('Vận hành mới');

    // Create a job in that department -> DELETE department returns 409
    const members = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const recId = members.body.items.find((m) => m.username === s.recruiter)!.userId as number;
    await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'Chuyên viên vận hành',
        departmentId: deptId,
        location: 'Hà Nội',
        employmentType: 'full_time',
        headcount: 1,
        ownerId: recId,
        description: 'Mô tả.',
      },
      s.ws,
    );
    expect((await sendJson(s.admin, 'DELETE', `/api/departments/${deptId}`, undefined, s.ws)).status).toBe(409);

    // PATCH & DELETE /api/email-templates/:id
    const tpl = await sendJson(s.recruiter, 'POST', '/api/email-templates', { name: 'Mẫu 1', subject: 'S1', body: 'B1' }, s.ws);
    const tplUpd = await sendJson(s.recruiter, 'PATCH', `/api/email-templates/${tpl.body.id}`, { name: 'Mẫu 1B', subject: 'S2', body: 'B2' }, s.ws);
    expect(tplUpd.status).toBe(200);
    expect(tplUpd.body.name).toBe('Mẫu 1B');
    expect((await sendJson(s.recruiter, 'DELETE', `/api/email-templates/${tpl.body.id}`, undefined, s.ws)).status).toBe(200);

    // GET/PATCH/DELETE /api/labels/:id
    const lbl = await sendJson(s.recruiter, 'POST', '/api/labels', { name: 'Tiềm năng', color: 'teal' }, s.ws);
    expect((await sendJson(s.recruiter, 'GET', '/api/labels', undefined, s.ws)).status).toBe(200);
    const lblUpd = await sendJson(s.recruiter, 'PATCH', `/api/labels/${lbl.body.id}`, { name: 'Rất tiềm năng', color: 'green' }, s.ws);
    expect(lblUpd.status).toBe(200);
    expect(lblUpd.body.name).toBe('Rất tiềm năng');
    expect((await sendJson(s.recruiter, 'DELETE', `/api/labels/${lbl.body.id}`, undefined, s.ws)).status).toBe(200);

    // GET /api/activities/recent
    const recent = await sendJson(s.owner, 'GET', '/api/activities/recent', undefined, s.ws);
    expect(recent.status).toBe(200);
    expect(Array.isArray(recent.body.items)).toBe(true);

    // Duplicate careersSlug -> 409
    const ws2 = await sendJson(s.owner, 'POST', '/api/workspaces', { name: 'Công ty Hai', color: 'purple' });
    const ws2Settings = await sendJson(s.owner, 'GET', '/api/settings', undefined, ws2.body.id);
    const takenSlug = ws2Settings.body.careersSlug as string;
    expect((await sendJson(s.owner, 'PATCH', '/api/settings', { careersSlug: takenSlug }, s.ws)).status).toBe(409);
  });
});
