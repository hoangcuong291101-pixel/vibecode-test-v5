export type JobStatus = 'draft' | 'open' | 'paused' | 'closed';

export type JobListItem = {
  id: number;
  title: string;
  departmentId: number;
  departmentName: string;
  departmentColor: string;
  location: string;
  employmentType: string;
  headcount: number;
  hiredCount: number;
  activeCount: number;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryVisible: boolean;
  deadline: string | null;
  ownerId: number;
  ownerName: string;
  status: JobStatus;
  createdAt: string;
};

export type JobDetail = JobListItem & {
  description: string;
  requirements: string;
  benefits: string;
  publishedAt: string | null;
  closedAt: string | null;
  criteria: { id: number; label: string; position: number }[];
  members: { userId: number; displayName: string; role: string }[];
  stageCounts: Record<string, number>;
};

type JobRow = {
  id: number;
  title: string;
  department_id: number;
  department_name: string;
  department_color: string;
  location: string;
  employment_type: string;
  headcount: number;
  hired_count: number;
  active_count: number;
  salary_min: number | null;
  salary_max: number | null;
  salary_visible: number;
  deadline: string | null;
  owner_id: number;
  owner_name: string;
  status: JobStatus;
  created_at: string;
  description?: string;
  requirements?: string;
  benefits?: string;
  published_at?: string | null;
  closed_at?: string | null;
};

const toListItem = (r: JobRow): JobListItem => ({
  id: r.id,
  title: r.title,
  departmentId: r.department_id,
  departmentName: r.department_name,
  departmentColor: r.department_color,
  location: r.location,
  employmentType: r.employment_type,
  headcount: r.headcount,
  hiredCount: r.hired_count,
  activeCount: r.active_count,
  salaryMin: r.salary_min,
  salaryMax: r.salary_max,
  salaryVisible: r.salary_visible === 1,
  deadline: r.deadline,
  ownerId: r.owner_id,
  ownerName: r.owner_name,
  status: r.status,
  createdAt: r.created_at,
});

export async function listJobs(
  db: D1Database,
  workspaceId: number,
  filters: { status?: string; departmentId?: number; q?: string; viewerUserId?: number | null },
): Promise<{ items: JobListItem[]; counts: Record<string, number> }> {
  const where: string[] = ['j.workspace_id = ?'];
  const params: (string | number)[] = [workspaceId];

  if (filters.viewerUserId != null) {
    where.push('EXISTS (SELECT 1 FROM job_members jm WHERE jm.job_id = j.id AND jm.user_id = ?)');
    params.push(filters.viewerUserId);
  }

  const countWhere = where.join(' AND ');
  const { results: countRows } = await db
    .prepare(`SELECT j.status, COUNT(*) AS cnt FROM jobs j WHERE ${countWhere} GROUP BY j.status`) // sql-safe: only fixed WHERE predicates are joined; values are bound
    .bind(...params)
    .all<{ status: string; cnt: number }>();

  const counts: Record<string, number> = { open: 0, draft: 0, paused: 0, closed: 0, all: 0 };
  for (const r of countRows) {
    counts[r.status] = r.cnt;
    counts.all += r.cnt;
  }

  if (filters.status && filters.status !== 'all') {
    where.push('j.status = ?');
    params.push(filters.status);
  }
  if (filters.departmentId) {
    where.push('j.department_id = ?');
    params.push(filters.departmentId);
  }
  if (filters.q) {
    where.push('(j.title LIKE ? OR j.location LIKE ?)'); // sql-safe: bound substring pattern preserves SQL wildcard search
    params.push(`%${filters.q}%`, `%${filters.q}%`);
  }

  const sql = `
    SELECT j.*, d.name AS department_name, d.color AS department_color, u.display_name AS owner_name,
      (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status = 'active' AND a.stage_key = 'hired') AS hired_count,
      (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status = 'active') AS active_count
    FROM jobs j
    JOIN departments d ON d.id = j.department_id
    JOIN users u ON u.id = j.owner_id
    WHERE ${where.join(' AND ')}
    ORDER BY CASE j.status WHEN 'open' THEN 0 WHEN 'paused' THEN 1 WHEN 'draft' THEN 2 ELSE 3 END, j.id DESC`;

  const { results } = await db.prepare(sql).bind(...params).all<JobRow>();
  return { items: results.map(toListItem), counts };
}

export async function findJobDetail(db: D1Database, workspaceId: number, jobId: number): Promise<JobDetail | null> {
  const row = await db
    .prepare(
      `SELECT j.*, d.name AS department_name, d.color AS department_color, u.display_name AS owner_name,
        (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status = 'active' AND a.stage_key = 'hired') AS hired_count,
        (SELECT COUNT(*) FROM applications a WHERE a.job_id = j.id AND a.status = 'active') AS active_count
       FROM jobs j
       JOIN departments d ON d.id = j.department_id
       JOIN users u ON u.id = j.owner_id
       WHERE j.workspace_id = ? AND j.id = ?`,
    )
    .bind(workspaceId, jobId)
    .first<JobRow>();
  if (!row) return null;

  const { results: criteria } = await db
    .prepare('SELECT id, label, position FROM job_criteria WHERE job_id = ? ORDER BY position, id')
    .bind(jobId)
    .all<{ id: number; label: string; position: number }>();

  const { results: members } = await db
    .prepare(
      `SELECT jm.user_id AS userId, u.display_name AS displayName, wm.role
       FROM job_members jm
       JOIN users u ON u.id = jm.user_id
       LEFT JOIN workspace_members wm ON wm.workspace_id = ? AND wm.user_id = jm.user_id
       WHERE jm.job_id = ?
       ORDER BY u.display_name COLLATE NOCASE`,
    )
    .bind(workspaceId, jobId)
    .all<{ userId: number; displayName: string; role: string }>();

  const { results: stageRows } = await db
    .prepare("SELECT stage_key, COUNT(*) AS cnt FROM applications WHERE job_id = ? AND status = 'active' GROUP BY stage_key")
    .bind(jobId)
    .all<{ stage_key: string; cnt: number }>();
  const stageCounts: Record<string, number> = {};
  for (const s of stageRows) stageCounts[s.stage_key] = s.cnt;

  return {
    ...toListItem(row),
    description: row.description ?? '',
    requirements: row.requirements ?? '',
    benefits: row.benefits ?? '',
    publishedAt: row.published_at ?? null,
    closedAt: row.closed_at ?? null,
    criteria,
    members,
    stageCounts,
  };
}

export async function insertJob(
  db: D1Database,
  workspaceId: number,
  input: {
    title: string;
    departmentId: number;
    location: string;
    employmentType: string;
    headcount: number;
    salaryMin: number | null;
    salaryMax: number | null;
    salaryVisible: boolean;
    description: string;
    requirements: string;
    benefits: string;
    deadline: string | null;
    ownerId: number;
    status: 'draft' | 'open';
    now: string;
    criteria: string[];
    memberIds: number[];
  },
): Promise<number> {
  const pubAt = input.status === 'open' ? input.now : null;
  const res = await db
    .prepare(
      `INSERT INTO jobs (workspace_id, title, department_id, location, employment_type, headcount, salary_min, salary_max, salary_visible, description, requirements, benefits, deadline, owner_id, status, published_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      workspaceId,
      input.title,
      input.departmentId,
      input.location,
      input.employmentType,
      input.headcount,
      input.salaryMin,
      input.salaryMax,
      input.salaryVisible ? 1 : 0,
      input.description,
      input.requirements,
      input.benefits,
      input.deadline,
      input.ownerId,
      input.status,
      pubAt,
      input.now,
      input.now,
    )
    .run();
  const jobId = res.meta.last_row_id;

  const stmts: D1PreparedStatement[] = [];
  input.criteria.forEach((label, idx) => {
    stmts.push(db.prepare('INSERT INTO job_criteria (job_id, label, position) VALUES (?, ?, ?)').bind(jobId, label, idx));
  });
  for (const uid of new Set(input.memberIds)) {
    stmts.push(db.prepare('INSERT OR IGNORE INTO job_members (job_id, user_id) VALUES (?, ?)').bind(jobId, uid));
  }
  if (stmts.length > 0) await db.batch(stmts);
  return jobId;
}

export async function updateJob(
  db: D1Database,
  workspaceId: number,
  jobId: number,
  input: {
    title: string;
    departmentId: number;
    location: string;
    employmentType: string;
    headcount: number;
    salaryMin: number | null;
    salaryMax: number | null;
    salaryVisible: boolean;
    description: string;
    requirements: string;
    benefits: string;
    deadline: string | null;
    ownerId: number;
    now: string;
    criteria?: string[];
    memberIds?: number[];
  },
): Promise<boolean> {
  const res = await db
    .prepare(
      `UPDATE jobs
       SET title = ?, department_id = ?, location = ?, employment_type = ?, headcount = ?, salary_min = ?, salary_max = ?, salary_visible = ?, description = ?, requirements = ?, benefits = ?, deadline = ?, owner_id = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
    )
    .bind(
      input.title,
      input.departmentId,
      input.location,
      input.employmentType,
      input.headcount,
      input.salaryMin,
      input.salaryMax,
      input.salaryVisible ? 1 : 0,
      input.description,
      input.requirements,
      input.benefits,
      input.deadline,
      input.ownerId,
      input.now,
      workspaceId,
      jobId,
    )
    .run();
  if (res.meta.changes === 0) return false;

  const stmts: D1PreparedStatement[] = [];
  if (input.criteria) {
    stmts.push(db.prepare('DELETE FROM job_criteria WHERE job_id = ?').bind(jobId));
    input.criteria.forEach((label, idx) => {
      stmts.push(db.prepare('INSERT INTO job_criteria (job_id, label, position) VALUES (?, ?, ?)').bind(jobId, label, idx));
    });
  }
  if (input.memberIds) {
    stmts.push(db.prepare('DELETE FROM job_members WHERE job_id = ?').bind(jobId));
    for (const uid of new Set(input.memberIds)) {
      stmts.push(db.prepare('INSERT OR IGNORE INTO job_members (job_id, user_id) VALUES (?, ?)').bind(jobId, uid));
    }
  }
  if (stmts.length > 0) await db.batch(stmts);
  return true;
}

export async function updateJobStatus(
  db: D1Database,
  workspaceId: number,
  jobId: number,
  status: JobStatus,
  now: string,
): Promise<void> {
  const pubClause = status === 'open' ? ', published_at = COALESCE(published_at, ?)' : '';
  const closedClause = status === 'closed' ? ', closed_at = ?' : status === 'open' ? ', closed_at = NULL' : '';
  const binds: (string | number)[] = [status, now];
  if (status === 'open') binds.push(now);
  if (status === 'closed') binds.push(now);
  binds.push(workspaceId, jobId);

  await db
    .prepare(`UPDATE jobs SET status = ?, updated_at = ?${pubClause}${closedClause} WHERE workspace_id = ? AND id = ?`) // sql-safe: fixed status update clauses; values are bound
    .bind(...binds)
    .run();
}

export async function replaceJobMembers(db: D1Database, jobId: number, userIds: number[]): Promise<void> {
  const stmts: D1PreparedStatement[] = [db.prepare('DELETE FROM job_members WHERE job_id = ?').bind(jobId)];
  for (const uid of new Set(userIds)) {
    stmts.push(db.prepare('INSERT OR IGNORE INTO job_members (job_id, user_id) VALUES (?, ?)').bind(jobId, uid));
  }
  await db.batch(stmts);
}

export async function hasApplications(db: D1Database, jobId: number): Promise<boolean> {
  const row = await db.prepare('SELECT 1 FROM applications WHERE job_id = ? LIMIT 1').bind(jobId).first();
  return row !== null;
}

export async function deleteJob(db: D1Database, workspaceId: number, jobId: number): Promise<boolean> {
  const res = await db.prepare('DELETE FROM jobs WHERE workspace_id = ? AND id = ?').bind(workspaceId, jobId).run();
  return res.meta.changes === 1;
}
