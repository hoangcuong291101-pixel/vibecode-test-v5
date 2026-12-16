import { BusinessError } from '../../core/errors';
import { hrCan as can } from '../../core/helpers/hr-roles';
import type { Access } from "../team-workspace/index";
import { buildCsv } from "./csv";
import { addDaysVn, formatVnDate, toVnDate } from "./vn-time";

export async function getOverviewReport(access: Access) {
  const full = can(access.role, 'overview.full');
  const today = toVnDate();
  const weekEnd = addDaysVn(today, 6);

  const myTasksRow = await access.db
    .prepare('SELECT COUNT(*) AS cnt FROM tasks WHERE workspace_id = ? AND assignee_id = ? AND done = 0')
    .bind(access.workspaceId, access.userId)
    .first<{ cnt: number }>();

  const todayIvRow = await access.db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM interviews i
       WHERE i.workspace_id = ? AND i.status = 'scheduled'
         AND date(datetime(i.scheduled_at, '+7 hours')) = ?
         ${full ? '' : 'AND EXISTS (SELECT 1 FROM interview_interviewers ii WHERE ii.interview_id = i.id AND ii.user_id = ?)'}`,
    )
    .bind(...(full ? [access.workspaceId, today] : [access.workspaceId, today, access.userId]))
    .first<{ cnt: number }>();

  const weekIvRow = await access.db
    .prepare(
      `SELECT COUNT(*) AS cnt FROM interviews i
       WHERE i.workspace_id = ? AND i.status = 'scheduled'
         AND date(datetime(i.scheduled_at, '+7 hours')) BETWEEN ? AND ?
         ${full ? '' : 'AND EXISTS (SELECT 1 FROM interview_interviewers ii WHERE ii.interview_id = i.id AND ii.user_id = ?)'}`,
    )
    .bind(...(full ? [access.workspaceId, today, weekEnd] : [access.workspaceId, today, weekEnd, access.userId]))
    .first<{ cnt: number }>();

  if (!full) {
    return {
      full: false,
      myOpenTasksCount: myTasksRow?.cnt ?? 0,
      todayInterviewsCount: todayIvRow?.cnt ?? 0,
      weekInterviewsCount: weekIvRow?.cnt ?? 0,
    };
  }

  const openJobsRow = await access.db
    .prepare("SELECT COUNT(*) AS cnt FROM jobs WHERE workspace_id = ? AND status = 'open'")
    .bind(access.workspaceId)
    .first<{ cnt: number }>();

  const unscreenedRow = await access.db
    .prepare("SELECT COUNT(*) AS cnt FROM applications WHERE workspace_id = ? AND stage_key = 'applied' AND status = 'active'")
    .bind(access.workspaceId)
    .first<{ cnt: number }>();

  const d7Start = `${addDaysVn(today, -6)}T00:00:00.000Z`;
  const d14Start = `${addDaysVn(today, -13)}T00:00:00.000Z`;

  const new7Row = await access.db
    .prepare('SELECT COUNT(*) AS cnt FROM applications WHERE workspace_id = ? AND applied_at >= ?')
    .bind(access.workspaceId, d7Start)
    .first<{ cnt: number }>();

  const prev7Row = await access.db
    .prepare('SELECT COUNT(*) AS cnt FROM applications WHERE workspace_id = ? AND applied_at >= ? AND applied_at < ?')
    .bind(access.workspaceId, d14Start, d7Start)
    .first<{ cnt: number }>();

  const rateRow = await access.db
    .prepare(
      `SELECT COUNT(*) AS total,
              SUM(CASE WHEN stage_key IN ('screening', 'interview', 'offer', 'hired') THEN 1 ELSE 0 END) AS passed
       FROM applications WHERE workspace_id = ?`,
    )
    .bind(access.workspaceId)
    .first<{ total: number; passed: number | null }>();

  const screeningPassRate = rateRow && rateRow.total > 0 ? Math.round(((rateRow.passed ?? 0) / rateRow.total) * 100) : 0;

  // Weekly series (8 weeks)
  const weeklySeries: { label: string; total: number; passed: number }[] = [];
  for (let w = 7; w >= 0; w--) {
    const start = addDaysVn(today, -(w * 7 + 6));
    const end = addDaysVn(today, -(w * 7));
    const row = await access.db
      .prepare(
        `SELECT COUNT(*) AS total,
                SUM(CASE WHEN stage_key IN ('screening', 'interview', 'offer', 'hired') THEN 1 ELSE 0 END) AS passed
         FROM applications
         WHERE workspace_id = ? AND date(datetime(applied_at, '+7 hours')) BETWEEN ? AND ?`,
      )
      .bind(access.workspaceId, start, end)
      .first<{ total: number; passed: number | null }>();
    weeklySeries.push({
      label: formatVnDate(end).slice(0, 5),
      total: row?.total ?? 0,
      passed: row?.passed ?? 0,
    });
  }

  // Source breakdown
  const { results: srcRows } = await access.db
    .prepare(
      `SELECT c.source, COUNT(*) AS total,
              SUM(CASE WHEN a.stage_key IN ('screening', 'interview', 'offer', 'hired') THEN 1 ELSE 0 END) AS passed
       FROM applications a
       JOIN candidates c ON c.id = a.candidate_id
       WHERE a.workspace_id = ?
       GROUP BY c.source`,
    )
    .bind(access.workspaceId)
    .all<{ source: string; total: number; passed: number | null }>();

  const sourcesOrder = ['careers_page', 'topcv', 'facebook', 'linkedin', 'vietnamworks', 'referral', 'other'];
  const srcMap = new Map(srcRows.map((r) => [r.source, r]));
  const sourceBreakdown = sourcesOrder.map((src) => ({
    source: src,
    total: srcMap.get(src)?.total ?? 0,
    passed: srcMap.get(src)?.passed ?? 0,
  }));

  return {
    full: true,
    openJobsCount: openJobsRow?.cnt ?? 0,
    unscreenedCount: unscreenedRow?.cnt ?? 0,
    newApps7d: new7Row?.cnt ?? 0,
    newAppsDelta: (new7Row?.cnt ?? 0) - (prev7Row?.cnt ?? 0),
    screeningPassRate,
    myOpenTasksCount: myTasksRow?.cnt ?? 0,
    todayInterviewsCount: todayIvRow?.cnt ?? 0,
    weekInterviewsCount: weekIvRow?.cnt ?? 0,
    weeklySeries,
    sourceBreakdown,
  };
}

export async function quickSearch(access: Access, rawQ: string) {
  const q = rawQ.trim();
  if ([...q].length < 2) {
    return { candidates: [], employees: [], jobs: [] };
  }
  const like = `%${q}%`;
  const fullView = can(access.role, 'candidate.view_all');

  const candSql = fullView
    ? `SELECT id, full_name AS name, email AS sub FROM candidates WHERE workspace_id = ? AND (full_name LIKE ? OR email LIKE ?) ORDER BY id DESC LIMIT 5`
    : `SELECT DISTINCT c.id, c.full_name AS name, c.email AS sub
       FROM candidates c
       JOIN applications a ON a.candidate_id = c.id
       JOIN job_members jm ON jm.job_id = a.job_id
       WHERE c.workspace_id = ? AND jm.user_id = ? AND (c.full_name LIKE ? OR c.email LIKE ?)
       ORDER BY c.id DESC LIMIT 5`;
  const { results: candidates } = await access.db
    .prepare(candSql)
    .bind(...(fullView ? [access.workspaceId, like, like] : [access.workspaceId, access.userId, like, like]))
    .all<{ id: number; name: string; sub: string | null }>();

  const jobSql = can(access.role, 'job.view_all')
    ? `SELECT id, title AS name, location AS sub FROM jobs WHERE workspace_id = ? AND title LIKE ? ORDER BY id DESC LIMIT 5`
    : `SELECT j.id, j.title AS name, j.location AS sub
       FROM jobs j JOIN job_members jm ON jm.job_id = j.id
       WHERE j.workspace_id = ? AND jm.user_id = ? AND j.title LIKE ? ORDER BY j.id DESC LIMIT 5`;
  const { results: jobs } = await access.db
    .prepare(jobSql)
    .bind(...(can(access.role, 'job.view_all') ? [access.workspaceId, like] : [access.workspaceId, access.userId, like]))
    .all<{ id: number; name: string; sub: string | null }>();

  let employees: { id: number; name: string; sub: string | null }[] = [];
  if (can(access.role, 'employee.view_basic')) {
    const { results: emps } = await access.db
      .prepare('SELECT id, full_name AS name, title AS sub FROM employees WHERE workspace_id = ? AND (full_name LIKE ? OR title LIKE ?) ORDER BY id DESC LIMIT 5')
      .bind(access.workspaceId, like, like)
      .all<{ id: number; name: string; sub: string | null }>();
    employees = emps;
  }

  return { candidates, employees, jobs };
}

export async function exportCandidatesCsv(access: Access, query: { jobId?: string; stage?: string; status?: string }) {
  if (!can(access.role, 'export.candidates')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được xuất CSV ứng viên.');
  }
  const where: string[] = ['a.workspace_id = ?'];
  const params: (string | number)[] = [access.workspaceId];
  if (query.jobId) {
    where.push('a.job_id = ?');
    params.push(Number(query.jobId));
  }
  if (query.stage) {
    where.push('a.stage_key = ?');
    params.push(query.stage);
  }
  if (query.status && query.status !== 'all') {
    where.push('a.status = ?');
    params.push(query.status);
  }

  const { results } = await access.db
    .prepare(
      `SELECT c.full_name, c.email, c.phone, j.title AS job_title, ps.label AS stage_label,
              a.status, c.source, a.applied_at,
              (SELECT ROUND(AVG(sr.score), 1) FROM interviews iv JOIN scorecards sc ON sc.interview_id = iv.id JOIN scorecard_ratings sr ON sr.scorecard_id = sc.id WHERE iv.application_id = a.id) AS avg_score
       FROM applications a
       JOIN candidates c ON c.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       JOIN pipeline_stages ps ON ps.workspace_id = a.workspace_id AND ps.key = a.stage_key
       WHERE ${where.join(' AND ')}
       ORDER BY a.applied_at DESC`,
    )
    .bind(...params)
    .all<{
      full_name: string;
      email: string | null;
      phone: string | null;
      job_title: string;
      stage_label: string;
      status: string;
      source: string;
      applied_at: string;
      avg_score: number | null;
    }>();

  const statusText = (s: string) => (s === 'rejected' ? 'Đã loại' : 'Đang xét');
  const rows = results.map((r) => [
    r.full_name,
    r.email ?? '',
    r.phone ?? '',
    r.job_title,
    r.stage_label,
    statusText(r.status),
    r.source,
    formatVnDate(r.applied_at.slice(0, 10)),
    r.avg_score ?? '',
  ]);

  return buildCsv(['Họ tên', 'Email', 'Số điện thoại', 'Tin tuyển dụng', 'Vòng', 'Trạng thái', 'Nguồn', 'Ngày nộp', 'Điểm TB'], rows);
}
