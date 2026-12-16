export type ActivityKind = 'note' | 'call' | 'email' | 'system';

export type ActivityItem = {
  id: number;
  candidateId: number;
  candidateName?: string;
  applicationId: number | null;
  kind: ActivityKind;
  content: string;
  actorId: number | null;
  actorName: string | null;
  createdAt: string;
};

type ActivityRow = {
  id: number;
  candidate_id: number;
  candidate_name?: string;
  application_id: number | null;
  kind: ActivityKind;
  content: string;
  actor_id: number | null;
  actor_name: string | null;
  created_at: string;
};

const toActivity = (r: ActivityRow): ActivityItem => ({
  id: r.id,
  candidateId: r.candidate_id,
  ...(r.candidate_name !== undefined ? { candidateName: r.candidate_name } : {}),
  applicationId: r.application_id,
  kind: r.kind,
  content: r.content,
  actorId: r.actor_id,
  actorName: r.actor_name,
  createdAt: r.created_at,
});

export async function insertActivity(
  db: D1Database,
  input: {
    workspaceId: number;
    candidateId: number;
    applicationId: number | null;
    kind: ActivityKind;
    content: string;
    actorId: number | null;
    createdAt: string;
  },
): Promise<number> {
  const res = await db
    .prepare(
      `INSERT INTO activities (workspace_id, candidate_id, application_id, kind, content, actor_id, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(input.workspaceId, input.candidateId, input.applicationId, input.kind, input.content, input.actorId, input.createdAt)
    .run();
  await db
    .prepare('UPDATE candidates SET last_activity_at = ?, updated_at = ? WHERE id = ?')
    .bind(input.createdAt, input.createdAt, input.candidateId)
    .run();
  return res.meta.last_row_id;
}

export async function listByCandidate(db: D1Database, workspaceId: number, candidateId: number): Promise<ActivityItem[]> {
  const { results } = await db
    .prepare(
      `SELECT a.id, a.candidate_id, a.application_id, a.kind, a.content, a.actor_id, u.display_name AS actor_name, a.created_at
       FROM activities a
       LEFT JOIN users u ON u.id = a.actor_id
       WHERE a.workspace_id = ? AND a.candidate_id = ?
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT 100`,
    )
    .bind(workspaceId, candidateId)
    .all<ActivityRow>();
  return results.map(toActivity);
}

export async function listRecent(
  db: D1Database,
  workspaceId: number,
  userId: number,
  fullView: boolean,
  limit = 10,
): Promise<ActivityItem[]> {
  if (fullView) {
    const { results } = await db
      .prepare(
        `SELECT a.id, a.candidate_id, c.full_name AS candidate_name, a.application_id, a.kind, a.content, a.actor_id, u.display_name AS actor_name, a.created_at
         FROM activities a
         JOIN candidates c ON c.id = a.candidate_id
         LEFT JOIN users u ON u.id = a.actor_id
         WHERE a.workspace_id = ?
         ORDER BY a.created_at DESC, a.id DESC
         LIMIT ?`,
      )
      .bind(workspaceId, limit)
      .all<ActivityRow>();
    return results.map(toActivity);
  }

  const { results } = await db
    .prepare(
      `SELECT a.id, a.candidate_id, c.full_name AS candidate_name, a.application_id, a.kind, a.content, a.actor_id, u.display_name AS actor_name, a.created_at
       FROM activities a
       JOIN candidates c ON c.id = a.candidate_id
       LEFT JOIN users u ON u.id = a.actor_id
       WHERE a.workspace_id = ?
         AND EXISTS (
           SELECT 1 FROM applications app
           JOIN job_members jm ON jm.job_id = app.job_id
           WHERE app.candidate_id = c.id AND jm.user_id = ?
         )
       ORDER BY a.created_at DESC, a.id DESC
       LIMIT ?`,
    )
    .bind(workspaceId, userId, limit)
    .all<ActivityRow>();
  return results.map(toActivity);
}
