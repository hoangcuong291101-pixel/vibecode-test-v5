export type Stage = { key: string; label: string; kind: 'open' | 'won'; position: number };

export type KanbanCard = {
  id: number;
  candidateId: number;
  candidateName: string;
  email: string | null;
  location: string | null;
  jobId: number;
  jobTitle: string;
  department: { name: string; color: string };
  stageKey: string;
  position: number;
  status: 'active' | 'rejected';
  rejectReason: string | null;
  rejectedAt: string | null;
  wonAt: string | null;
  appliedAt: string;
  stageChangedAt: string;
  isNew: boolean;
  canMove: boolean;
  source: string;
};

type CardRow = {
  id: number;
  candidate_id: number;
  candidate_name: string;
  email: string | null;
  location: string | null;
  job_id: number;
  job_title: string;
  department_name: string;
  department_color: string;
  stage_key: string;
  position: number;
  status: 'active' | 'rejected';
  reject_reason: string | null;
  rejected_at: string | null;
  won_at: string | null;
  applied_at: string;
  stage_changed_at: string;
  seen_at: string | null;
  source: string;
};

const toCard = (r: CardRow, canMove: boolean): KanbanCard => ({
  id: r.id,
  candidateId: r.candidate_id,
  candidateName: r.candidate_name,
  email: r.email,
  location: r.location,
  jobId: r.job_id,
  jobTitle: r.job_title,
  department: { name: r.department_name, color: r.department_color },
  stageKey: r.stage_key,
  position: r.position,
  status: r.status,
  rejectReason: r.reject_reason,
  rejectedAt: r.rejected_at,
  wonAt: r.won_at,
  appliedAt: r.applied_at,
  stageChangedAt: r.stage_changed_at,
  isNew: r.seen_at === null,
  canMove: canMove && r.status === 'active',
  source: r.source,
});

export async function listStages(db: D1Database, workspaceId: number): Promise<Stage[]> {
  const { results } = await db
    .prepare('SELECT key, label, kind, position FROM pipeline_stages WHERE workspace_id = ? ORDER BY position')
    .bind(workspaceId)
    .all<Stage>();
  return results;
}

export async function renameStage(db: D1Database, workspaceId: number, key: string, label: string): Promise<Stage | null> {
  const res = await db
    .prepare('UPDATE pipeline_stages SET label = ? WHERE workspace_id = ? AND key = ?')
    .bind(label, workspaceId, key)
    .run();
  if (res.meta.changes === 0) return null;
  return db
    .prepare('SELECT key, label, kind, position FROM pipeline_stages WHERE workspace_id = ? AND key = ?')
    .bind(workspaceId, key)
    .first<Stage>();
}

export async function listBoardCards(
  db: D1Database,
  workspaceId: number,
  filters: {
    jobId?: number;
    q?: string;
    mineUserId?: number;
    source?: string;
    labelId?: number;
    status: 'active' | 'rejected';
    viewerUserId: number | null;
    canMove: boolean;
  },
): Promise<{ cards: KanbanCard[]; rejectedCount: number }> {
  const baseWhere: string[] = ['a.workspace_id = ?'];
  const baseParams: (string | number)[] = [workspaceId];

  if (filters.viewerUserId !== null) {
    baseWhere.push(
      `(EXISTS (SELECT 1 FROM job_members jm WHERE jm.job_id = a.job_id AND jm.user_id = ?)
        OR EXISTS (SELECT 1 FROM interviews i JOIN interview_interviewers ii ON ii.interview_id = i.id WHERE i.application_id = a.id AND ii.user_id = ?))`,
    );
    baseParams.push(filters.viewerUserId, filters.viewerUserId);
  }
  if (filters.jobId) {
    baseWhere.push('a.job_id = ?');
    baseParams.push(filters.jobId);
  } else {
    baseWhere.push("j.status IN ('open', 'paused')");
  }
  if (filters.mineUserId) {
    baseWhere.push('j.owner_id = ?');
    baseParams.push(filters.mineUserId);
  }
  if (filters.source) {
    baseWhere.push('c.source = ?');
    baseParams.push(filters.source);
  }
  if (filters.labelId) {
    baseWhere.push('EXISTS (SELECT 1 FROM candidate_labels cl WHERE cl.candidate_id = c.id AND cl.label_id = ?)');
    baseParams.push(filters.labelId);
  }
  if (filters.q) {
    baseWhere.push('(c.full_name LIKE ? OR c.email LIKE ? OR j.title LIKE ?)'); // sql-safe: bound substring pattern preserves SQL wildcard search
    const pattern = `%${filters.q}%`;
    baseParams.push(pattern, pattern, pattern);
  }

  const rejRow = await db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM applications a
       JOIN candidates c ON c.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       WHERE ${baseWhere.join(' AND ')} AND a.status = 'rejected'`,
    )
    .bind(...baseParams)
    .first<{ cnt: number }>();

  const whereWithStatus = [...baseWhere, 'a.status = ?'];
  const paramsWithStatus = [...baseParams, filters.status];
  const order = filters.status === 'rejected' ? 'a.rejected_at DESC, a.id DESC' : 'a.position ASC, a.id ASC';

  const { results } = await db
    .prepare(
      `SELECT a.id, a.candidate_id, c.full_name AS candidate_name, c.email, c.location, c.source,
              a.job_id, j.title AS job_title, d.name AS department_name, d.color AS department_color,
              a.stage_key, a.position, a.status, a.reject_reason, a.rejected_at, a.won_at, a.applied_at, a.stage_changed_at, a.seen_at
       FROM applications a
       JOIN candidates c ON c.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       JOIN departments d ON d.id = j.department_id
       WHERE ${whereWithStatus.join(' AND ')}
       ORDER BY ${order}`,
    )
    .bind(...paramsWithStatus)
    .all<CardRow>();

  return {
    cards: results.map((r) => toCard(r, filters.canMove)),
    rejectedCount: rejRow?.cnt ?? 0,
  };
}

export async function listApplicationsTable(
  db: D1Database,
  workspaceId: number,
  filters: {
    jobId?: number;
    stage?: string;
    source?: string;
    labelId?: number;
    status?: string;
    q?: string;
    viewerUserId: number | null;
    page: number;
    pageSize: number;
  },
) {
  const where: string[] = ['a.workspace_id = ?'];
  const params: (string | number)[] = [workspaceId];

  if (filters.viewerUserId !== null) {
    where.push(
      `(EXISTS (SELECT 1 FROM job_members jm WHERE jm.job_id = a.job_id AND jm.user_id = ?)
        OR EXISTS (SELECT 1 FROM interviews i JOIN interview_interviewers ii ON ii.interview_id = i.id WHERE i.application_id = a.id AND ii.user_id = ?))`,
    );
    params.push(filters.viewerUserId, filters.viewerUserId);
  }
  if (filters.jobId) {
    where.push('a.job_id = ?');
    params.push(filters.jobId);
  }
  if (filters.stage) {
    where.push('a.stage_key = ?');
    params.push(filters.stage);
  }
  if (filters.source) {
    where.push('c.source = ?');
    params.push(filters.source);
  }
  if (filters.labelId) {
    where.push('EXISTS (SELECT 1 FROM candidate_labels cl WHERE cl.candidate_id = c.id AND cl.label_id = ?)');
    params.push(filters.labelId);
  }
  if (filters.status && filters.status !== 'all') {
    if (filters.status === 'hired') {
      where.push("a.status = 'active' AND a.stage_key = 'hired'");
    } else {
      where.push('a.status = ?');
      params.push(filters.status);
    }
  }
  if (filters.q) {
    where.push('(c.full_name LIKE ? OR c.email LIKE ? OR j.title LIKE ?)'); // sql-safe: bound substring pattern preserves SQL wildcard search
    const pattern = `%${filters.q}%`;
    params.push(pattern, pattern, pattern);
  }

  const totalRow = await db
    .prepare(
      `SELECT COUNT(*) AS cnt
       FROM applications a
       JOIN candidates c ON c.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       WHERE ${where.join(' AND ')}`,
    )
    .bind(...params)
    .first<{ cnt: number }>();

  const offset = (filters.page - 1) * filters.pageSize;
  const { results } = await db
    .prepare(
      `SELECT a.id, a.candidate_id, c.full_name AS candidate_name, c.email, c.phone, c.location, c.source,
              a.job_id, j.title AS job_title, a.stage_key, ps.label AS stage_label,
              a.status, a.applied_at, a.seen_at,
              (SELECT ROUND(AVG(sr.score), 1)
               FROM interviews iv
               JOIN scorecards sc ON sc.interview_id = iv.id
               JOIN scorecard_ratings sr ON sr.scorecard_id = sc.id
               WHERE iv.application_id = a.id) AS avg_score
       FROM applications a
       JOIN candidates c ON c.id = a.candidate_id
       JOIN jobs j ON j.id = a.job_id
       JOIN pipeline_stages ps ON ps.workspace_id = a.workspace_id AND ps.key = a.stage_key
       WHERE ${where.join(' AND ')}
       ORDER BY a.applied_at DESC, a.id DESC
       LIMIT ? OFFSET ?`,
    )
    .bind(...params, filters.pageSize, offset)
    .all<{
      id: number;
      candidate_id: number;
      candidate_name: string;
      email: string | null;
      phone: string | null;
      location: string | null;
      source: string;
      job_id: number;
      job_title: string;
      stage_key: string;
      stage_label: string;
      status: string;
      applied_at: string;
      seen_at: string | null;
      avg_score: number | null;
    }>();

  return {
    items: results.map((r) => ({
      id: r.id,
      candidateId: r.candidate_id,
      candidateName: r.candidate_name,
      email: r.email,
      phone: r.phone,
      location: r.location,
      source: r.source,
      jobId: r.job_id,
      jobTitle: r.job_title,
      stageKey: r.stage_key,
      stageLabel: r.stage_label,
      status: r.status,
      appliedAt: r.applied_at,
      isNew: r.seen_at === null,
      avgScore: r.avg_score,
    })),
    total: totalRow?.cnt ?? 0,
    page: filters.page,
    pageSize: filters.pageSize,
  };
}
