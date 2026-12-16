import { describe, expect, it } from 'vitest';
import { callApi } from "../../../core/tests/support/auth-helpers";
import { createHrScenario, send, sendJson } from "../../../core/tests/support/hr-helpers";

describe('employees module routes', () => {
  it('R1 converts hired candidate to employee, masks sensitive fields for recruiter, and exports CSV', async () => {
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

    const cand = await sendJson(
      s.recruiter,
      'POST',
      '/api/candidates',
      { fullName: 'Vũ Hoàng Nam', email: 'nam@example.com', jobId, source: 'referral' },
      s.ws,
    );
    const appId = cand.body.applicationId as number;

    // Cannot convert before hired stage -> 400
    expect(
      (
        await sendJson(
          s.recruiter,
          'POST',
          `/api/applications/${appId}/convert`,
          { departmentId: deptId, title: 'Nhân viên kinh doanh', startDate: '2026-12-13' },
          s.ws,
        )
      ).status,
    ).toBe(400);

    // Move to hired, then convert -> 201
    await sendJson(s.recruiter, 'POST', `/api/applications/${appId}/move`, { stage: 'hired', index: 0 }, s.ws);
    const conv = await sendJson(
      s.recruiter,
      'POST',
      `/api/applications/${appId}/convert`,
      { departmentId: deptId, title: 'Nhân viên kinh doanh', startDate: '2026-12-13', copyCv: false },
      s.ws,
    );
    expect(conv.status).toBe(201);
    const empId = conv.body.employeeId as number;

    // Admin updates salary & ID number
    const upd = await sendJson(
      s.admin,
      'PATCH',
      `/api/employees/${empId}`,
      {
        fullName: 'Vũ Hoàng Nam',
        departmentId: deptId,
        title: 'Nhân viên kinh doanh',
        startDate: '2026-12-13',
        contractType: 'fixed_term',
        status: 'active',
        baseSalary: 15000000,
        idNumber: '001200012345',
      },
      s.ws,
    );
    expect(upd.status).toBe(200);
    expect(upd.body.baseSalary).toBe(15000000);

    // Recruiter sees employee without sensitive fields
    const recEmp = await sendJson(s.recruiter, 'GET', `/api/employees/${empId}`, undefined, s.ws);
    expect(recEmp.status).toBe(200);
    expect(recEmp.body.baseSalary).toBeNull();
    expect(recEmp.body.idNumber).toBeNull();

    // Interviewer cannot see employees -> 403
    expect((await sendJson(s.interviewer, 'GET', '/api/employees', undefined, s.ws)).status).toBe(403);

    // Employee CSV export
    expect((await send(s.recruiter, 'GET', '/api/exports/employees.csv', undefined, s.ws)).status).toBe(403);
    expect((await send(s.owner, 'GET', '/api/exports/employees.csv', undefined, s.ws)).status).toBe(200);
  });

  it('supports POST/DELETE employee, employee file upload, copyCv: true, double-convert 409, status left validation, and recruiter 403', async () => {
    const s = await createHrScenario();
    const depts = await sendJson(s.owner, 'GET', '/api/departments', undefined, s.ws);
    const deptId = depts.body.items[0].id;
    const members = await sendJson(s.owner, 'GET', '/api/workspace/members', undefined, s.ws);
    const recId = members.body.items.find((m) => m.username === s.recruiter)!.userId as number;

    // status 'left' without leftDate -> 400
    expect(
      (
        await sendJson(
          s.admin,
          'POST',
          '/api/employees',
          {
            fullName: 'Lê Nghỉ',
            departmentId: deptId,
            title: 'Nhân viên',
            startDate: '2026-01-01',
            contractType: 'indefinite',
            status: 'left',
          },
          s.ws,
        )
      ).status,
    ).toBe(400);

    // Recruiter cannot create or delete employees -> 403
    expect(
      (
        await sendJson(
          s.recruiter,
          'POST',
          '/api/employees',
          {
            fullName: 'Test',
            departmentId: deptId,
            title: 'Dev',
            startDate: '2026-01-01',
            contractType: 'probation',
          },
          s.ws,
        )
      ).status,
    ).toBe(403);

    // Admin creates & deletes employee, uploads file
    const emp = await sendJson(
      s.admin,
      'POST',
      '/api/employees',
      {
        fullName: 'Đặng Thị Hoa',
        departmentId: deptId,
        title: 'Kế toán trưởng',
        startDate: '2026-02-01',
        contractType: 'indefinite',
        baseSalary: 25000000,
      },
      s.ws,
    );
    expect(emp.status).toBe(201);
    const empId = emp.body.id;

    const docForm = new FormData();
    docForm.set('title', 'Hợp đồng lao động');
    docForm.set('file', new File([new TextEncoder().encode('%PDF-1.4\n%%EOF\n')], 'hdld.pdf', { type: 'application/pdf' }));
    const upDoc = await callApi(`/api/employees/${empId}/files`, { method: 'POST', body: docForm, headers: { 'X-Workspace-Id': String(s.ws) } }, s.admin);
    expect(upDoc.status).toBe(201);

    expect((await sendJson(s.recruiter, 'DELETE', `/api/employees/${empId}`, undefined, s.ws)).status).toBe(403);
    expect((await sendJson(s.admin, 'DELETE', `/api/employees/${empId}`, undefined, s.ws)).status).toBe(200);

    // Convert with copyCv: true + double-convert blocked (409)
    const jobRes = await sendJson(
      s.recruiter,
      'POST',
      '/api/jobs',
      {
        title: 'Frontend Dev',
        departmentId: deptId,
        location: 'HCM',
        employmentType: 'full_time',
        headcount: 1,
        ownerId: recId,
        description: 'React',
        status: 'open',
      },
      s.ws,
    );
    const cand = await sendJson(
      s.recruiter,
      'POST',
      '/api/candidates',
      { fullName: 'Trần Minh Quân', email: 'quan@example.com', jobId: jobRes.body.id, source: 'linkedin' },
      s.ws,
    );
    const cvForm = new FormData();
    cvForm.set('file', new File([new TextEncoder().encode('%PDF-1.4\n%%EOF\n')], 'quan-cv.pdf', { type: 'application/pdf' }));
    await callApi(`/api/candidates/${cand.body.candidateId}/files`, { method: 'POST', body: cvForm, headers: { 'X-Workspace-Id': String(s.ws) } }, s.recruiter);

    await sendJson(s.recruiter, 'POST', `/api/applications/${cand.body.applicationId}/move`, { stage: 'hired', index: 0 }, s.ws);
    const conv1 = await sendJson(
      s.recruiter,
      'POST',
      `/api/applications/${cand.body.applicationId}/convert`,
      { departmentId: deptId, title: 'Frontend Dev', startDate: '2026-12-13', copyCv: true },
      s.ws,
    );
    expect(conv1.status).toBe(201);

    const empDetail = await sendJson(s.admin, 'GET', `/api/employees/${conv1.body.employeeId}`, undefined, s.ws);
    expect((empDetail.body.files as unknown[]).length).toBe(1);

    // Double convert -> 409
    const conv2 = await sendJson(
      s.recruiter,
      'POST',
      `/api/applications/${cand.body.applicationId}/convert`,
      { departmentId: deptId, title: 'Frontend Dev', startDate: '2026-12-13' },
      s.ws,
    );
    expect(conv2.status).toBe(409);
  });
});
