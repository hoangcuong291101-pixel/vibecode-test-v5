import { BusinessError } from '../../core/errors';
import { hrCan as can, type HrRole as Role } from '../../core/helpers/hr-roles';
import type { Access } from "../team-workspace/index";

export async function visibleJobIds(
  db: D1Database,
  workspaceId: number,
  userId: number,
  role: string,
): Promise<number[] | null> {
  if (can(role, 'job.view_all')) return null; // null means all jobs in workspace
  const { results } = await db
    .prepare(
      `SELECT j.id FROM jobs j
       JOIN job_members jm ON jm.job_id = j.id
       WHERE j.workspace_id = ? AND jm.user_id = ?`,
    )
    .bind(workspaceId, userId)
    .all<{ id: number }>();
  return results.map((r) => r.id);
}

export async function assertJobVisible(access: Access, jobId: number): Promise<void> {
  const row = await access.db
    .prepare('SELECT id FROM jobs WHERE id = ? AND workspace_id = ?')
    .bind(jobId, access.workspaceId)
    .first<{ id: number }>();
  if (!row) throw new BusinessError(404, 'Không tìm thấy tin tuyển dụng này.');
  if (can(access.role, 'job.view_all')) return;
  const member = await access.db
    .prepare('SELECT 1 FROM job_members WHERE job_id = ? AND user_id = ?')
    .bind(jobId, access.userId)
    .first();
  if (!member) throw new BusinessError(404, 'Không tìm thấy tin tuyển dụng này.');
}

export async function assertCandidateVisible(access: Access, candidateId: number): Promise<void> {
  const row = await access.db
    .prepare('SELECT id FROM candidates WHERE id = ? AND workspace_id = ?')
    .bind(candidateId, access.workspaceId)
    .first<{ id: number }>();
  if (!row) throw new BusinessError(404, 'Không tìm thấy ứng viên này.');
  if (can(access.role, 'candidate.view_all')) return;

  // Interviewer: visible if candidate applied to a job they are on the hiring team for,
  // OR if they were invited to an interview for this candidate.
  const allowed = await access.db
    .prepare(
      `SELECT 1 FROM applications a
       WHERE a.candidate_id = ? AND a.workspace_id = ?
         AND (
           EXISTS (SELECT 1 FROM job_members jm WHERE jm.job_id = a.job_id AND jm.user_id = ?)
           OR EXISTS (
             SELECT 1 FROM interviews i
             JOIN interview_interviewers ii ON ii.interview_id = i.id
             WHERE i.application_id = a.id AND ii.user_id = ?
           )
         )
       LIMIT 1`,
    )
    .bind(candidateId, access.workspaceId, access.userId, access.userId)
    .first();
  if (!allowed) throw new BusinessError(404, 'Không tìm thấy ứng viên này.');
}

export async function assertApplicationVisible(access: Access, applicationId: number): Promise<{ candidateId: number; jobId: number }> {
  const row = await access.db
    .prepare('SELECT candidate_id, job_id FROM applications WHERE id = ? AND workspace_id = ?')
    .bind(applicationId, access.workspaceId)
    .first<{ candidate_id: number; job_id: number }>();
  if (!row) throw new BusinessError(404, 'Không tìm thấy hồ sơ ứng tuyển này.');
  if (!can(access.role, 'candidate.view_all')) {
    const allowed = await access.db
      .prepare(
        `SELECT 1 FROM applications a
         WHERE a.id = ?
           AND (
             EXISTS (SELECT 1 FROM job_members jm WHERE jm.job_id = a.job_id AND jm.user_id = ?)
             OR EXISTS (
               SELECT 1 FROM interviews i
               JOIN interview_interviewers ii ON ii.interview_id = i.id
               WHERE i.application_id = a.id AND ii.user_id = ?
             )
           )`,
      )
      .bind(applicationId, access.userId, access.userId)
      .first();
    if (!allowed) throw new BusinessError(404, 'Không tìm thấy hồ sơ ứng tuyển này.');
  }
  return { candidateId: row.candidate_id, jobId: row.job_id };
}
