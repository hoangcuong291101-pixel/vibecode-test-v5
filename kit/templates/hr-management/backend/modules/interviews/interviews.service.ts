import { BusinessError } from '../../core/errors';
import { hrCan as can } from '../../core/helpers/hr-roles';
import { parseId } from '../../core/helpers/validation';
import type { Access } from "../team-workspace/index";
import { findMembership } from "../team-workspace/index";
import { assertApplicationVisible, assertCandidateVisible } from "../recruiting/index";
import { logSystem } from "../recruiting/index";
import { moveToStage } from "../recruiting/index";
import { formatVnDateTime } from "../recruiting/index";
import type {
  CreateInterviewInput,
  CreateTaskInput,
  SubmitScorecardInput,
  UpdateInterviewInput,
  UpdateTaskInput,
} from "./interviews.schema";

const INT_NOT_FOUND = 'Không tìm thấy buổi phỏng vấn này.';

function toUtcIsoFromVn(date: string, time: string): string {
  // VN is UTC+7
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const utc = Date.UTC(y, m - 1, d, hh - 7, mm, 0, 0);
  return new Date(utc).toISOString();
}

export async function listInterviews(
  access: Access,
  query: { from?: string; to?: string; mine?: string },
) {
  const onlyMine = !can(access.role, 'interview.manage') || query.mine === '1';
  const where: string[] = ['i.workspace_id = ?'];
  const params: (string | number)[] = [access.workspaceId];

  if (onlyMine) {
    where.push('EXISTS (SELECT 1 FROM interview_interviewers ii WHERE ii.interview_id = i.id AND ii.user_id = ?)');
    params.push(access.userId);
  }
  if (query.from) {
    where.push('i.scheduled_at >= ?');
    params.push(`${query.from}T00:00:00.000Z`);
  }
  if (query.to) {
    where.push('i.scheduled_at <= ?');
    params.push(`${query.to}T23:59:59.999Z`);
  }

  const { results } = await access.db
    .prepare(
      `SELECT i.id, i.application_id AS applicationId, a.candidate_id AS candidateId,
              c.full_name AS candidateName, a.job_id AS jobId, j.title AS jobTitle,
              i.title, i.scheduled_at AS scheduledAt, i.duration_minutes AS durationMinutes,
              i.format, i.location_or_link AS locationOrLink, i.notes, i.status
       FROM interviews i
       JOIN applications a ON a.id = i.application_id
       JOIN candidates c ON c.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       WHERE ${where.join(' AND ')}
       ORDER BY i.scheduled_at ASC, i.id ASC`,
    )
    .bind(...params)
    .all<{
      id: number;
      applicationId: number;
      candidateId: number;
      candidateName: string;
      jobId: number;
      jobTitle: string;
      title: string;
      scheduledAt: string;
      durationMinutes: number;
      format: string;
      locationOrLink: string | null;
      notes: string | null;
      status: string;
    }>();

  const items = [];
  for (const row of results) {
    const { results: ivs } = await access.db
      .prepare(
        `SELECT ii.user_id AS userId, u.display_name AS displayName,
                EXISTS (SELECT 1 FROM scorecards s WHERE s.interview_id = ii.interview_id AND s.interviewer_id = ii.user_id) AS hasSubmitted
         FROM interview_interviewers ii
         JOIN users u ON u.id = ii.user_id
         WHERE ii.interview_id = ?
         ORDER BY u.display_name COLLATE NOCASE`,
      )
      .bind(row.id)
      .all<{ userId: number; displayName: string; hasSubmitted: number }>();

    items.push({
      ...row,
      interviewers: ivs.map((i) => ({ userId: i.userId, displayName: i.displayName, submitted: i.hasSubmitted === 1 })),
      submittedCount: ivs.filter((i) => i.hasSubmitted === 1).length,
      totalInterviewers: ivs.length,
      isInvited: ivs.some((i) => i.userId === access.userId),
    });
  }

  return { items };
}

async function checkConflicts(
  db: D1Database,
  workspaceId: number,
  scheduledAt: string,
  durationMinutes: number,
  interviewerIds: number[],
  excludeInterviewId = 0,
): Promise<string[]> {
  const startMs = new Date(scheduledAt).getTime();
  const endMs = startMs + durationMinutes * 60_000;
  const warnings: string[] = [];

  for (const uid of interviewerIds) {
    const { results } = await db
      .prepare(
        `SELECT i.id, i.scheduled_at, i.duration_minutes, u.display_name
         FROM interviews i
         JOIN interview_interviewers ii ON ii.interview_id = i.id
         JOIN users u ON u.id = ii.user_id
         WHERE i.workspace_id = ? AND i.status = 'scheduled' AND ii.user_id = ? AND i.id <> ?`,
      )
      .bind(workspaceId, uid, excludeInterviewId)
      .all<{ id: number; scheduled_at: string; duration_minutes: number; display_name: string }>();

    for (const r of results) {
      const rStart = new Date(r.scheduled_at).getTime();
      const rEnd = rStart + r.duration_minutes * 60_000;
      if (startMs < rEnd && endMs > rStart) {
        const timeStr = formatVnDateTime(r.scheduled_at).split(' ')[1];
        warnings.push(`${r.display_name} đã có lịch lúc ${timeStr} hôm đó.`);
        break;
      }
    }
  }
  return warnings;
}

export async function createInterview(access: Access, parse: () => CreateInterviewInput) {
  if (!can(access.role, 'interview.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được lên lịch phỏng vấn.');
  }
  const input = parse();
  const { candidateId, jobId } = await assertApplicationVisible(access, input.applicationId);
  const cand = await access.db
    .prepare('SELECT full_name FROM candidates WHERE id = ?')
    .bind(candidateId)
    .first<{ full_name: string }>();

  const uniqueIds = [...new Set(input.interviewerIds)];
  for (const uid of uniqueIds) {
    const role = await findMembership(access.db, access.workspaceId, uid);
    if (!role) throw new BusinessError(400, 'Người phỏng vấn không thuộc doanh nghiệp này.');
  }

  const scheduledAt = toUtcIsoFromVn(input.date, input.startTime);
  const conflicts = await checkConflicts(access.db, access.workspaceId, scheduledAt, input.durationMinutes, uniqueIds);
  const now = new Date().toISOString();

  const res = await access.db
    .prepare(
      `INSERT INTO interviews (workspace_id, application_id, title, scheduled_at, duration_minutes, format, location_or_link, notes, status, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'scheduled', ?, ?, ?)`,
    )
    .bind(
      access.workspaceId,
      input.applicationId,
      input.title,
      scheduledAt,
      input.durationMinutes,
      input.format,
      input.locationOrLink ?? null,
      input.notes ?? null,
      access.userId,
      now,
      now,
    )
    .run();
  const interviewId = res.meta.last_row_id;

  const stmts: D1PreparedStatement[] = [];
  for (const uid of uniqueIds) {
    stmts.push(access.db.prepare('INSERT INTO interview_interviewers (interview_id, user_id) VALUES (?, ?)').bind(interviewId, uid));
    stmts.push(access.db.prepare('INSERT OR IGNORE INTO job_members (job_id, user_id) VALUES (?, ?)').bind(jobId, uid));
    stmts.push(
      access.db
        .prepare(
          `INSERT INTO tasks (workspace_id, title, candidate_id, interview_id, kind, assignee_id, due_date, done, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'scorecard', ?, ?, 0, ?, ?, ?)`,
        )
        .bind(access.workspaceId, `Chấm phiếu: ${cand?.full_name ?? 'Ứng viên'}`, candidateId, interviewId, uid, input.date, access.userId, now, now),
    );
  }
  await access.db.batch(stmts);

  // Auto-move application from applied/screening to interview
  const appRow = await access.db
    .prepare('SELECT stage_key, status FROM applications WHERE id = ?')
    .bind(input.applicationId)
    .first<{ stage_key: string; status: string }>();
  if (appRow && appRow.status === 'active' && (appRow.stage_key === 'applied' || appRow.stage_key === 'screening')) {
    await moveToStage(access.db, access.workspaceId, input.applicationId, 'interview', 0, access.userId, true);
  }

  await logSystem(
    access.db,
    access.workspaceId,
    candidateId,
    input.applicationId,
    `Lên lịch ${input.title} (${formatVnDateTime(scheduledAt)}).`,
    access.userId,
    now,
  );

  return { id: interviewId, conflicts };
}

export async function updateInterview(access: Access, rawId: string, parse: () => UpdateInterviewInput) {
  if (!can(access.role, 'interview.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được sửa lịch.');
  }
  const interviewId = parseId(rawId, INT_NOT_FOUND);
  const existing = await access.db
    .prepare('SELECT i.id, i.application_id, a.candidate_id, c.full_name FROM interviews i JOIN applications a ON a.id = i.application_id JOIN candidates c ON c.id = a.candidate_id WHERE i.id = ? AND i.workspace_id = ?')
    .bind(interviewId, access.workspaceId)
    .first<{ id: number; application_id: number; candidate_id: number; full_name: string }>();
  if (!existing) throw new BusinessError(404, INT_NOT_FOUND);

  const input = parse();
  const uniqueIds = [...new Set(input.interviewerIds)];
  const scheduledAt = toUtcIsoFromVn(input.date, input.startTime);
  const conflicts = await checkConflicts(access.db, access.workspaceId, scheduledAt, input.durationMinutes, uniqueIds, interviewId);
  const now = new Date().toISOString();

  await access.db.batch([
    access.db
      .prepare(
        `UPDATE interviews SET title = ?, scheduled_at = ?, duration_minutes = ?, format = ?, location_or_link = ?, notes = ?, updated_at = ? WHERE id = ?`,
      )
      .bind(input.title, scheduledAt, input.durationMinutes, input.format, input.locationOrLink ?? null, input.notes ?? null, now, interviewId),
    access.db.prepare('DELETE FROM interview_interviewers WHERE interview_id = ?').bind(interviewId),
    access.db.prepare("DELETE FROM tasks WHERE interview_id = ? AND kind = 'scorecard' AND done = 0").bind(interviewId),
    ...uniqueIds.map((uid) =>
      access.db.prepare('INSERT INTO interview_interviewers (interview_id, user_id) VALUES (?, ?)').bind(interviewId, uid),
    ),
    ...uniqueIds.map((uid) =>
      access.db
        .prepare(
          `INSERT INTO tasks (workspace_id, title, candidate_id, interview_id, kind, assignee_id, due_date, done, created_by, created_at, updated_at)
           VALUES (?, ?, ?, ?, 'scorecard', ?, ?, 0, ?, ?, ?)`,
        )
        .bind(access.workspaceId, `Chấm phiếu: ${existing.full_name}`, existing.candidate_id, interviewId, uid, input.date, access.userId, now, now),
    ),
  ]);

  return { id: interviewId, conflicts };
}

export async function cancelInterview(access: Access, rawId: string) {
  if (!can(access.role, 'interview.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được huỷ buổi phỏng vấn.');
  }
  const interviewId = parseId(rawId, INT_NOT_FOUND);
  const existing = await access.db
    .prepare('SELECT i.id, i.title, i.application_id, a.candidate_id FROM interviews i JOIN applications a ON a.id = i.application_id WHERE i.id = ? AND i.workspace_id = ?')
    .bind(interviewId, access.workspaceId)
    .first<{ id: number; title: string; application_id: number; candidate_id: number }>();
  if (!existing) throw new BusinessError(404, INT_NOT_FOUND);

  const now = new Date().toISOString();
  await access.db.batch([
    access.db.prepare("UPDATE interviews SET status = 'cancelled', updated_at = ? WHERE id = ?").bind(now, interviewId),
    access.db.prepare("DELETE FROM tasks WHERE interview_id = ? AND kind = 'scorecard'").bind(interviewId),
  ]);
  await logSystem(access.db, access.workspaceId, existing.candidate_id, existing.application_id, `Đã huỷ buổi ${existing.title}.`, access.userId, now);
  return { ok: true };
}

export async function getCandidateScorecards(access: Access, rawCandidateId: string) {
  const candidateId = parseId(rawCandidateId, 'Không tìm thấy ứng viên này.');
  await assertCandidateVisible(access, candidateId);

  const { results: interviews } = await access.db
    .prepare(
      `SELECT i.id, i.application_id AS applicationId, a.job_id AS jobId, j.title AS jobTitle,
              i.title, i.scheduled_at AS scheduledAt, i.duration_minutes AS durationMinutes,
              i.format, i.location_or_link AS locationOrLink, i.notes, i.status
       FROM interviews i
       JOIN applications a ON a.id = i.application_id
       JOIN jobs j ON j.id = a.job_id
       WHERE a.candidate_id = ? AND i.workspace_id = ?
       ORDER BY i.scheduled_at DESC`,
    )
    .bind(candidateId, access.workspaceId)
    .all<{
      id: number;
      applicationId: number;
      jobId: number;
      jobTitle: string;
      title: string;
      scheduledAt: string;
      durationMinutes: number;
      format: string;
      locationOrLink: string | null;
      notes: string | null;
      status: string;
    }>();

  const canViewAllScorecards = can(access.role, 'scorecard.view_all');
  const enriched = [];

  for (const iv of interviews) {
    const { results: criteria } = await access.db
      .prepare('SELECT id, label, position FROM job_criteria WHERE job_id = ? ORDER BY position, id')
      .bind(iv.jobId)
      .all<{ id: number; label: string; position: number }>();

    const { results: ivs } = await access.db
      .prepare(
        `SELECT ii.user_id AS userId, u.display_name AS displayName
         FROM interview_interviewers ii
         JOIN users u ON u.id = ii.user_id
         WHERE ii.interview_id = ?`,
      )
      .bind(iv.id)
      .all<{ userId: number; displayName: string }>();

    const isInvited = ivs.some((x) => x.userId === access.userId);
    const { results: cards } = await access.db
      .prepare(
        `SELECT sc.id, sc.interviewer_id AS interviewerId, u.display_name AS interviewerName,
                sc.recommendation, sc.overall_comment AS overallComment, sc.submitted_at AS submittedAt
         FROM scorecards sc
         JOIN users u ON u.id = sc.interviewer_id
         WHERE sc.interview_id = ?`,
      )
      .bind(iv.id)
      .all<{
        id: number;
        interviewerId: number;
        interviewerName: string;
        recommendation: string;
        overallComment: string | null;
        submittedAt: string;
      }>();

    const mySubmitted = cards.some((c) => c.interviewerId === access.userId);
    const revealOthers = canViewAllScorecards || mySubmitted;

    const visibleCards = [];
    for (const sc of cards) {
      if (!revealOthers && sc.interviewerId !== access.userId) continue;
      const { results: ratings } = await access.db
        .prepare('SELECT criterion_id AS criterionId, score, comment FROM scorecard_ratings WHERE scorecard_id = ?')
        .bind(sc.id)
        .all<{ criterionId: number; score: number; comment: string | null }>();
      const avg = ratings.length ? Number((ratings.reduce((s, r) => s + r.score, 0) / ratings.length).toFixed(1)) : 0;
      visibleCards.push({ ...sc, avgScore: avg, ratings });
    }

    enriched.push({
      ...iv,
      criteria,
      interviewers: ivs,
      isInvited,
      mySubmitted,
      hiddenCount: revealOthers ? 0 : cards.filter((c) => c.interviewerId !== access.userId).length,
      scorecards: visibleCards,
    });
  }

  return { items: enriched };
}

export async function submitScorecard(access: Access, rawInterviewId: string, parse: () => SubmitScorecardInput) {
  const interviewId = parseId(rawInterviewId, INT_NOT_FOUND);
  const iv = await access.db
    .prepare(
      `SELECT i.id, i.application_id, a.job_id, a.candidate_id
       FROM interviews i
       JOIN applications a ON a.id = i.application_id
       WHERE i.id = ? AND i.workspace_id = ?`,
    )
    .bind(interviewId, access.workspaceId)
    .first<{ id: number; application_id: number; job_id: number; candidate_id: number }>();
  if (!iv) throw new BusinessError(404, INT_NOT_FOUND);

  const invited = await access.db
    .prepare('SELECT 1 FROM interview_interviewers WHERE interview_id = ? AND user_id = ?')
    .bind(interviewId, access.userId)
    .first();
  if (!invited) throw new BusinessError(403, 'Chỉ người phỏng vấn được mời mới chấm phiếu buổi này.');

  const input = parse();
  const { results: criteria } = await access.db
    .prepare('SELECT id FROM job_criteria WHERE job_id = ?')
    .bind(iv.job_id)
    .all<{ id: number }>();
  const critIds = new Set(criteria.map((c) => c.id));
  if (input.ratings.length !== critIds.size || input.ratings.some((r) => !critIds.has(r.criterionId))) {
    throw new BusinessError(400, `Vui lòng chấm đủ ${critIds.size} tiêu chí.`);
  }

  const now = new Date().toISOString();
  const existing = await access.db
    .prepare('SELECT id FROM scorecards WHERE interview_id = ? AND interviewer_id = ?')
    .bind(interviewId, access.userId)
    .first<{ id: number }>();

  let scorecardId: number;
  if (existing) {
    scorecardId = existing.id;
    await access.db.batch([
      access.db
        .prepare('UPDATE scorecards SET recommendation = ?, overall_comment = ?, updated_at = ? WHERE id = ?')
        .bind(input.recommendation, input.overallComment ?? null, now, scorecardId),
      access.db.prepare('DELETE FROM scorecard_ratings WHERE scorecard_id = ?').bind(scorecardId),
    ]);
  } else {
    const res = await access.db
      .prepare(
        `INSERT INTO scorecards (workspace_id, interview_id, interviewer_id, recommendation, overall_comment, submitted_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(access.workspaceId, interviewId, access.userId, input.recommendation, input.overallComment ?? null, now, now)
      .run();
    scorecardId = res.meta.last_row_id;
  }

  const stmts: D1PreparedStatement[] = input.ratings.map((r) =>
    access.db
      .prepare('INSERT INTO scorecard_ratings (scorecard_id, criterion_id, score, comment) VALUES (?, ?, ?, ?)')
      .bind(scorecardId, r.criterionId, r.score, r.comment ?? null),
  );
  stmts.push(
    access.db
      .prepare("UPDATE tasks SET done = 1, done_at = ?, updated_at = ? WHERE interview_id = ? AND assignee_id = ? AND kind = 'scorecard'")
      .bind(now, now, interviewId, access.userId),
  );
  await access.db.batch(stmts);

  await logSystem(access.db, access.workspaceId, iv.candidate_id, iv.application_id, 'Đã nộp phiếu đánh giá phỏng vấn.', access.userId, now);
  return { id: scorecardId };
}

export async function listMyTasks(access: Access, scope: string | undefined) {
  const limit = scope === 'all' ? 50 : 10;
  const where = scope === 'all' ? 't.workspace_id = ? AND t.assignee_id = ?' : 't.workspace_id = ? AND t.assignee_id = ? AND t.done = 0';
  const { results } = await access.db
    .prepare(
      `SELECT t.id, t.title, t.candidate_id AS candidateId, c.full_name AS candidateName,
              t.interview_id AS interviewId, t.kind, t.assignee_id AS assigneeId, u.display_name AS assigneeName,
              t.due_date AS dueDate, t.done, t.done_at AS doneAt
       FROM tasks t
       LEFT JOIN candidates c ON c.id = t.candidate_id
       JOIN users u ON u.id = t.assignee_id
       WHERE ${where}
       ORDER BY t.done ASC, CASE WHEN t.due_date IS NULL THEN 1 ELSE 0 END, t.due_date ASC, t.id DESC
       LIMIT ?`,
    )
    .bind(access.workspaceId, access.userId, limit)
    .all();
  return { items: results };
}

export async function listCandidateTasks(access: Access, rawCandidateId: string) {
  const candidateId = parseId(rawCandidateId, 'Không tìm thấy ứng viên này.');
  await assertCandidateVisible(access, candidateId);
  const { results } = await access.db
    .prepare(
      `SELECT t.id, t.title, t.candidate_id AS candidateId, t.interview_id AS interviewId,
              t.kind, t.assignee_id AS assigneeId, u.display_name AS assigneeName,
              t.due_date AS dueDate, t.done, t.done_at AS doneAt
       FROM tasks t
       JOIN users u ON u.id = t.assignee_id
       WHERE t.workspace_id = ? AND t.candidate_id = ?
       ORDER BY t.done ASC, t.due_date ASC, t.id DESC`,
    )
    .bind(access.workspaceId, candidateId)
    .all();
  return { items: results };
}

export async function createTask(access: Access, parse: () => CreateTaskInput) {
  if (!can(access.role, 'task.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được giao việc.');
  }
  const input = parse();
  if (input.candidateId) {
    await assertCandidateVisible(access, input.candidateId);
  }
  const member = await findMembership(access.db, access.workspaceId, input.assigneeId);
  if (!member) throw new BusinessError(400, 'Người được giao việc không thuộc doanh nghiệp này.');
  const now = new Date().toISOString();
  const res = await access.db
    .prepare(
      `INSERT INTO tasks (workspace_id, title, candidate_id, kind, assignee_id, due_date, done, created_by, created_at, updated_at)
       VALUES (?, ?, ?, 'manual', ?, ?, 0, ?, ?, ?)`,
    )
    .bind(access.workspaceId, input.title, input.candidateId ?? null, input.assigneeId, input.dueDate ?? null, access.userId, now, now)
    .run();
  return { id: res.meta.last_row_id };
}

export async function updateTask(access: Access, rawId: string, parse: () => UpdateTaskInput) {
  const taskId = parseId(rawId, 'Không tìm thấy việc này.');
  const existing = await access.db
    .prepare('SELECT id, assignee_id, done FROM tasks WHERE id = ? AND workspace_id = ?')
    .bind(taskId, access.workspaceId)
    .first<{ id: number; assignee_id: number; done: number }>();
  if (!existing) throw new BusinessError(404, 'Không tìm thấy việc này.');
  if (!can(access.role, 'task.manage') && existing.assignee_id !== access.userId) {
    throw new BusinessError(403, 'Bạn không có quyền sửa việc này.');
  }
  const input = parse();
  const now = new Date().toISOString();
  const doneVal = input.done !== undefined ? (input.done ? 1 : 0) : existing.done;
  const doneAt = input.done === true ? now : input.done === false ? null : undefined;
  if (doneAt !== undefined) {
    await access.db
      .prepare('UPDATE tasks SET done = ?, done_at = ?, title = COALESCE(?, title), due_date = COALESCE(?, due_date), updated_at = ? WHERE id = ?')
      .bind(doneVal, doneAt, input.title ?? null, input.dueDate ?? null, now, taskId)
      .run();
  } else {
    await access.db
      .prepare('UPDATE tasks SET title = COALESCE(?, title), due_date = COALESCE(?, due_date), updated_at = ? WHERE id = ?')
      .bind(input.title ?? null, input.dueDate ?? null, now, taskId)
      .run();
  }
  return { ok: true };
}

export async function deleteTask(access: Access, rawId: string) {
  if (!can(access.role, 'task.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được xoá việc.');
  }
  const taskId = parseId(rawId, 'Không tìm thấy việc này.');
  const res = await access.db
    .prepare("DELETE FROM tasks WHERE id = ? AND workspace_id = ? AND kind = 'manual'")
    .bind(taskId, access.workspaceId)
    .run();
  if (res.meta.changes === 0) throw new BusinessError(404, 'Không tìm thấy việc này.');
}
