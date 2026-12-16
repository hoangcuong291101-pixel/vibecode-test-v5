import { BusinessError } from '../../core/errors';
import { parseInput } from '../../core/helpers/input';
import { parseId } from '../../core/helpers/validation';
import type { ObjectStorage } from '../../core/lib/storage';
import { readDocumentUpload, storeDocument } from "../document-upload/index";
import { logSystem } from './activities.service';
import { toVnDate } from "./vn-time";
import { publicApplySchema } from "./jobs.schema";

const RATE_LIMIT_MAX = 5;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;

async function findPublicWorkspace(db: D1Database, slug: string) {
  const row = await db
    .prepare(
      `SELECT w.id, w.name, ws.contact_email, ws.careers_slug, ws.careers_enabled, ws.careers_intro, ws.ip_salt
       FROM workspace_settings ws
       JOIN workspaces w ON w.id = ws.workspace_id
       WHERE ws.careers_slug = ?`,
    )
    .bind(slug.trim().toLowerCase())
    .first<{
      id: number;
      name: string;
      contact_email: string | null;
      careers_slug: string;
      careers_enabled: number;
      careers_intro: string;
      ip_salt: string;
    }>();
  if (!row || row.careers_enabled !== 1) {
    throw new BusinessError(404, 'Không tìm thấy trang tuyển dụng này.');
  }
  return row;
}

export async function getCareersPage(db: D1Database, slug: string) {
  const ws = await findPublicWorkspace(db, slug);
  const today = toVnDate();
  const { results: jobs } = await db
    .prepare(
      `SELECT j.id, j.title, d.id AS departmentId, d.name AS departmentName, d.color AS departmentColor,
              j.location, j.employment_type AS employmentType, j.headcount,
              j.salary_min AS salaryMin, j.salary_max AS salaryMax, j.salary_visible AS salaryVisible,
              j.deadline
       FROM jobs j
       JOIN departments d ON d.id = j.department_id
       WHERE j.workspace_id = ? AND j.status = 'open' AND (j.deadline IS NULL OR j.deadline >= ?)
       ORDER BY j.published_at DESC, j.id DESC`,
    )
    .bind(ws.id, today)
    .all<{
      id: number;
      title: string;
      departmentId: number;
      departmentName: string;
      departmentColor: string;
      location: string;
      employmentType: string;
      headcount: number;
      salaryMin: number | null;
      salaryMax: number | null;
      salaryVisible: number;
      deadline: string | null;
    }>();

  const items = jobs.map((j) => ({
    ...j,
    salaryMin: j.salaryVisible === 1 ? j.salaryMin : null,
    salaryMax: j.salaryVisible === 1 ? j.salaryMax : null,
    salaryVisible: j.salaryVisible === 1,
  }));

  return {
    company: {
      name: ws.name,
      slug: ws.careers_slug,
      intro: ws.careers_intro,
      contactEmail: ws.contact_email,
    },
    items,
  };
}

export async function getPublicJob(db: D1Database, slug: string, rawJobId: string) {
  const ws = await findPublicWorkspace(db, slug);
  const jobId = parseId(rawJobId, 'Không tìm thấy vị trí tuyển dụng này.');
  const row = await db
    .prepare(
      `SELECT j.id, j.title, d.name AS departmentName, d.color AS departmentColor,
              j.location, j.employment_type AS employmentType, j.headcount,
              j.salary_min AS salaryMin, j.salary_max AS salaryMax, j.salary_visible AS salaryVisible,
              j.deadline, j.status, j.description, j.requirements, j.benefits
       FROM jobs j
       JOIN departments d ON d.id = j.department_id
       WHERE j.workspace_id = ? AND j.id = ?`,
    )
    .bind(ws.id, jobId)
    .first<{
      id: number;
      title: string;
      departmentName: string;
      departmentColor: string;
      location: string;
      employmentType: string;
      headcount: number;
      salaryMin: number | null;
      salaryMax: number | null;
      salaryVisible: number;
      deadline: string | null;
      status: string;
      description: string;
      requirements: string;
      benefits: string;
    }>();
  if (!row || row.status === 'draft') {
    throw new BusinessError(404, 'Không tìm thấy vị trí tuyển dụng này.');
  }
  const today = toVnDate();
  const isAccepting = row.status === 'open' && (row.deadline === null || row.deadline >= today);
  return {
    company: {
      name: ws.name,
      slug: ws.careers_slug,
      contactEmail: ws.contact_email,
    },
    job: {
      id: row.id,
      title: row.title,
      departmentName: row.departmentName,
      departmentColor: row.departmentColor,
      location: row.location,
      employmentType: row.employmentType,
      headcount: row.headcount,
      salaryMin: row.salaryVisible === 1 ? row.salaryMin : null,
      salaryMax: row.salaryVisible === 1 ? row.salaryMax : null,
      salaryVisible: row.salaryVisible === 1,
      deadline: row.deadline,
      description: row.description,
      requirements: row.requirements,
      benefits: row.benefits,
      isAccepting,
    },
  };
}

async function hashIp(ip: string, salt: string): Promise<string> {
  const bytes = new TextEncoder().encode(`${salt}:${ip}`);
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export async function submitPublicApplication(
  db: D1Database,
  bucket: ObjectStorage,
  slug: string,
  rawJobId: string,
  request: Request,
  parseBody: () => Promise<Record<string, string | File | (string | File)[]>>,
) {
  const ws = await findPublicWorkspace(db, slug);
  const jobId = parseId(rawJobId, 'Không tìm thấy vị trí tuyển dụng này.');
  const job = await db
    .prepare('SELECT id, title, status, deadline FROM jobs WHERE workspace_id = ? AND id = ?')
    .bind(ws.id, jobId)
    .first<{ id: number; title: string; status: string; deadline: string | null }>();
  if (!job || job.status === 'draft') {
    throw new BusinessError(404, 'Không tìm thấy vị trí tuyển dụng này.');
  }
  const today = toVnDate();
  if (job.status !== 'open' || (job.deadline !== null && job.deadline < today)) {
    throw new BusinessError(400, 'Vị trí này đã ngừng nhận hồ sơ.');
  }

  // Rate limit by IP hash
  const ip = request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for') ?? 'local';
  const ipHash = await hashIp(ip, ws.ip_salt);
  const cutoff = new Date(Date.now() - RATE_LIMIT_WINDOW_MS).toISOString();
  const countRow = await db
    .prepare('SELECT COUNT(*) AS cnt FROM public_submissions WHERE workspace_id = ? AND ip_hash = ? AND created_at > ?')
    .bind(ws.id, ipHash, cutoff)
    .first<{ cnt: number }>();
  if ((countRow?.cnt ?? 0) >= RATE_LIMIT_MAX) {
    throw new BusinessError(429, 'Bạn gửi quá nhiều lần. Vui lòng thử lại sau ít phút.');
  }

  const upload = await readDocumentUpload(request, parseBody, 'candidate');
  const parsed = parseInput(publicApplySchema, {
    fullName: upload.fields.fullName,
    email: upload.fields.email,
    phone: upload.fields.phone,
    source: upload.fields.source || 'careers_page',
    coverLetter: upload.fields.coverLetter || '',
    consent: upload.fields.consent === 'true',
    website: upload.fields.website,
  });

  // Honeypot: silently succeed without saving
  if (parsed.website && parsed.website.trim() !== '') {
    return { ok: true };
  }

  const now = new Date().toISOString();
  await db
    .prepare('INSERT INTO public_submissions (workspace_id, ip_hash, created_at) VALUES (?, ?, ?)')
    .bind(ws.id, ipHash, now)
    .run();

  // Reuse existing candidate by email or create new
  let candidate = await db
    .prepare('SELECT id FROM candidates WHERE workspace_id = ? AND lower(email) = lower(?)')
    .bind(ws.id, parsed.email)
    .first<{ id: number }>();

  let candidateId: number;
  if (candidate) {
    candidateId = candidate.id;
    const dupApp = await db
      .prepare('SELECT 1 FROM applications WHERE candidate_id = ? AND job_id = ?')
      .bind(candidateId, job.id)
      .first();
    if (dupApp) {
      throw new BusinessError(409, 'Email này đã ứng tuyển vị trí này rồi.');
    }
  } else {
    const res = await db
      .prepare(
        `INSERT INTO candidates (workspace_id, full_name, email, phone, source, last_activity_at, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)`,
      )
      .bind(ws.id, parsed.fullName, parsed.email, parsed.phone, parsed.source, now, now, now)
      .run();
    candidateId = res.meta.last_row_id;
  }

  // Store CV
  const fileInfo = await storeDocument(db, bucket, {
    workspaceId: ws.id,
    ownerType: 'candidate',
    ownerId: candidateId,
    title: upload.originalName,
    uploadedBy: null,
    bytes: upload.bytes,
    contentType: upload.contentType,
    originalName: upload.originalName,
  });
  await db
    .prepare('UPDATE candidates SET primary_file_id = ?, updated_at = ? WHERE id = ?')
    .bind(fileInfo.id, now, candidateId)
    .run();

  // Shift active applications in 'applied' stage +1, insert new at position 0
  const [, insertedApp] = await db.batch([
    db.prepare("UPDATE applications SET position = position + 1 WHERE workspace_id = ? AND stage_key = 'applied' AND status = 'active'").bind(ws.id),
    db
      .prepare(
        `INSERT INTO applications (workspace_id, candidate_id, job_id, stage_key, position, status, stage_changed_at, cover_letter, applied_at, updated_at)
         VALUES (?, ?, ?, 'applied', 0, 'active', ?, ?, ?, ?)`,
      )
      .bind(ws.id, candidateId, job.id, now, parsed.coverLetter, now, now),
  ]);
  const appId = insertedApp.meta.last_row_id;

  const sourceLabel: Record<string, string> = {
    careers_page: 'Trang tuyển dụng',
    facebook: 'Facebook',
    topcv: 'TopCV',
    vietnamworks: 'VietnamWorks',
    linkedin: 'LinkedIn',
    referral: 'Giới thiệu',
    other: 'Khác',
  };
  await logSystem(
    db,
    ws.id,
    candidateId,
    appId,
    `Nộp hồ sơ vào ${job.title} qua trang tuyển dụng (nguồn: ${sourceLabel[parsed.source] ?? parsed.source}).`,
    null,
    now,
  );

  return { ok: true, applicationId: appId };
}
