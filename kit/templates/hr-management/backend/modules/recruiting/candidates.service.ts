import { BusinessError } from '../../core/errors';
import { hrCan as can } from '../../core/helpers/hr-roles';
import { parseId } from '../../core/helpers/validation';
import type { Access } from "../team-workspace/index";
import * as candidatesRepo from './candidates.repo';
import { listByOwner, readDocumentUpload, removeFiles, storeDocument } from "../document-upload/index";
import * as labelsRepo from './labels.repo';
import { assertApplicationVisible, assertCandidateVisible } from './access.service';
import { logSystem } from './activities.service';
import type {
  AddApplicationInput,
  CandidateLabelsInput,
  CreateCandidateInput,
  MoveApplicationInput,
  RejectApplicationInput,
  RenameStageInput,
  UpdateCandidateInput,
} from "./candidates.schema";

const CAND_NOT_FOUND = 'Không tìm thấy ứng viên này.';
const APP_NOT_FOUND = 'Không tìm thấy hồ sơ ứng tuyển này.';

export async function listPipelineStages(access: Access) {
  return { items: await candidatesRepo.listStages(access.db, access.workspaceId) };
}

export async function renamePipelineStage(access: Access, key: string, parse: () => RenameStageInput) {
  if (!can(access.role, 'settings.manage')) {
    throw new BusinessError(403, 'Chỉ quản trị được đổi tên vòng.');
  }
  const { label } = parse();
  const updated = await candidatesRepo.renameStage(access.db, access.workspaceId, key, label);
  if (!updated) throw new BusinessError(404, 'Không tìm thấy vòng này.');
  return updated;
}

export async function getBoard(
  access: Access,
  query: { jobId?: string; q?: string; mine?: string; source?: string; label?: string; status?: string },
) {
  const stages = await candidatesRepo.listStages(access.db, access.workspaceId);
  const status: 'active' | 'rejected' = query.status === 'rejected' ? 'rejected' : 'active';
  const canMove = can(access.role, 'pipeline.move');
  const viewerUserId = can(access.role, 'candidate.view_all') ? null : access.userId;

  const { cards, rejectedCount } = await candidatesRepo.listBoardCards(access.db, access.workspaceId, {
    jobId: query.jobId ? Number(query.jobId) || undefined : undefined,
    q: query.q?.trim() || undefined,
    mineUserId: query.mine === '1' ? access.userId : undefined,
    source: query.source || undefined,
    labelId: query.label ? Number(query.label) || undefined : undefined,
    status,
    viewerUserId,
    canMove,
  });

  const cutoff90 = new Date(Date.now() - 90 * 86400_000).toISOString();
  const columns = stages.map((stage) => {
    let items = cards.filter((c) => c.stageKey === stage.key);
    if (status === 'active' && stage.kind === 'won') {
      items = items.filter((c) => !c.wonAt || c.wonAt >= cutoff90);
    }
    const count = items.length;
    return {
      stage,
      count,
      items: items.slice(0, 100),
      hasMore: count > 100,
    };
  });

  return { columns, rejectedCount };
}

export async function listApplications(
  access: Access,
  query: { jobId?: string; stage?: string; source?: string; label?: string; status?: string; q?: string; page?: string },
) {
  const viewerUserId = can(access.role, 'candidate.view_all') ? null : access.userId;
  const page = Math.max(1, Number(query.page) || 1);
  return candidatesRepo.listApplicationsTable(access.db, access.workspaceId, {
    jobId: query.jobId ? Number(query.jobId) || undefined : undefined,
    stage: query.stage || undefined,
    source: query.source || undefined,
    labelId: query.label ? Number(query.label) || undefined : undefined,
    status: query.status || 'active',
    q: query.q?.trim() || undefined,
    viewerUserId,
    page,
    pageSize: 20,
  });
}

async function loadCardById(db: D1Database, workspaceId: number, appId: number, canMove: boolean) {
  const { cards } = await candidatesRepo.listBoardCards(db, workspaceId, {
    status: 'active',
    viewerUserId: null,
    canMove,
  });
  const active = cards.find((c) => c.id === appId);
  if (active) return active;
  const rej = await candidatesRepo.listBoardCards(db, workspaceId, {
    status: 'rejected',
    viewerUserId: null,
    canMove: false,
  });
  return rej.cards.find((c) => c.id === appId) ?? null;
}

export async function moveToStage(
  db: D1Database,
  workspaceId: number,
  applicationId: number,
  targetStageKey: string,
  targetIndex: number,
  actorId: number,
  canMoveAfter = true,
) {
  const stages = await candidatesRepo.listStages(db, workspaceId);
  const stageMap = new Map(stages.map((s) => [s.key, s]));
  const targetStage = stageMap.get(targetStageKey);
  if (!targetStage) throw new BusinessError(400, 'Vòng tuyển không hợp lệ.');

  const app = await db
    .prepare(
      `SELECT a.id, a.candidate_id, a.job_id, a.stage_key, a.position, a.status, a.employee_id, j.title AS job_title
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       WHERE a.id = ? AND a.workspace_id = ?`,
    )
    .bind(applicationId, workspaceId)
    .first<{
      id: number;
      candidate_id: number;
      job_id: number;
      stage_key: string;
      position: number;
      status: string;
      employee_id: number | null;
      job_title: string;
    }>();

  if (!app) throw new BusinessError(404, APP_NOT_FOUND);
  if (app.status === 'rejected') {
    throw new BusinessError(409, 'Ứng viên đã bị loại. Khôi phục trước khi chuyển vòng.');
  }

  const fromStage = stageMap.get(app.stage_key);
  if (fromStage?.kind === 'won' && targetStage.kind !== 'won' && app.employee_id !== null) {
    throw new BusinessError(409, 'Ứng viên đã thành nhân sự, không chuyển vòng được.');
  }

  // Read source & target columns
  const { results: srcRows } = await db
    .prepare(
      "SELECT id FROM applications WHERE workspace_id = ? AND stage_key = ? AND status = 'active' ORDER BY position ASC, id ASC",
    )
    .bind(workspaceId, app.stage_key)
    .all<{ id: number }>();

  const sameColumn = app.stage_key === targetStageKey;
  const srcIds = srcRows.map((r) => r.id).filter((id) => id !== app.id);

  let tgtIds: number[];
  if (sameColumn) {
    tgtIds = [...srcIds];
  } else {
    const { results: tgtRows } = await db
      .prepare(
        "SELECT id FROM applications WHERE workspace_id = ? AND stage_key = ? AND status = 'active' ORDER BY position ASC, id ASC",
      )
      .bind(workspaceId, targetStageKey)
      .all<{ id: number }>();
    tgtIds = tgtRows.map((r) => r.id);
  }

  const clamped = Math.max(0, Math.min(targetIndex, tgtIds.length));
  if (sameColumn) {
    const currentIdx = srcRows.findIndex((r) => r.id === app.id);
    if (currentIdx === clamped) {
      const card = await loadCardById(db, workspaceId, app.id, canMoveAfter);
      return { item: card, fromStage: app.stage_key, toStage: targetStageKey };
    }
  }

  tgtIds.splice(clamped, 0, app.id);

  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [];

  if (!sameColumn) {
    srcIds.forEach((id, idx) => {
      stmts.push(db.prepare('UPDATE applications SET position = ? WHERE id = ?').bind(idx, id));
    });
  }

  const wonVal = targetStage.kind === 'won' ? now : fromStage?.kind === 'won' ? null : undefined;
  tgtIds.forEach((id, idx) => {
    if (id === app.id) {
      if (wonVal !== undefined) {
        stmts.push(
          db
            .prepare(
              'UPDATE applications SET stage_key = ?, position = ?, won_at = ?, hired_at = ?, stage_changed_at = ?, updated_at = ? WHERE id = ?',
            )
            .bind(
              targetStageKey,
              idx,
              wonVal,
              wonVal,
              sameColumn ? app.stage_key : now,
              now,
              id,
            ),
        );
      } else {
        stmts.push(
          db
            .prepare(
              `UPDATE applications SET stage_key = ?, position = ?, ${sameColumn ? '' : 'stage_changed_at = ?, '}updated_at = ? WHERE id = ?`,
            )
            .bind(...(sameColumn ? [targetStageKey, idx, now, id] : [targetStageKey, idx, now, now, id])),
        );
      }
    } else {
      stmts.push(db.prepare('UPDATE applications SET position = ? WHERE id = ?').bind(idx, id));
    }
  });

  if (stmts.length > 0) await db.batch(stmts);

  if (!sameColumn) {
    const fromLabel = fromStage?.label ?? app.stage_key;
    let msg = `Chuyển vòng: ${fromLabel} → ${targetStage.label}`;
    if (targetStage.kind === 'won') {
      msg = `Đã nhận việc (tin ${app.job_title})`;
    } else if (fromStage?.kind === 'won') {
      msg = `Bỏ đánh dấu nhận việc, về vòng ${targetStage.label}`;
    }
    await logSystem(db, workspaceId, app.candidate_id, app.id, msg, actorId, now);
  }

  const card = await loadCardById(db, workspaceId, app.id, canMoveAfter);
  return { item: card, fromStage: app.stage_key, toStage: targetStageKey };
}

export async function moveApplication(access: Access, rawId: string, parse: () => MoveApplicationInput) {
  if (!can(access.role, 'pipeline.move')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được chuyển vòng.');
  }
  const appId = parseId(rawId, APP_NOT_FOUND);
  await assertApplicationVisible(access, appId);
  const { stage, index } = parse();
  return moveToStage(access.db, access.workspaceId, appId, stage, index, access.userId, true);
}

export async function rejectApplication(access: Access, rawId: string, parse: () => RejectApplicationInput) {
  if (!can(access.role, 'pipeline.move')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được chuyển vòng.');
  }
  const appId = parseId(rawId, APP_NOT_FOUND);
  await assertApplicationVisible(access, appId);
  const { reason } = parse();

  const app = await access.db
    .prepare('SELECT id, candidate_id, stage_key, status FROM applications WHERE id = ? AND workspace_id = ?')
    .bind(appId, access.workspaceId)
    .first<{ id: number; candidate_id: number; stage_key: string; status: string }>();
  if (!app) throw new BusinessError(404, APP_NOT_FOUND);
  if (app.status === 'rejected') throw new BusinessError(409, 'Ứng viên đã bị loại.');

  const { results: colRows } = await access.db
    .prepare("SELECT id FROM applications WHERE workspace_id = ? AND stage_key = ? AND status = 'active' ORDER BY position ASC, id ASC")
    .bind(access.workspaceId, app.stage_key)
    .all<{ id: number }>();

  const now = new Date().toISOString();
  const stmts: D1PreparedStatement[] = [
    access.db
      .prepare("UPDATE applications SET status = 'rejected', rejected_at = ?, reject_reason = ?, updated_at = ? WHERE id = ?")
      .bind(now, reason, now, app.id),
  ];
  colRows
    .filter((r) => r.id !== app.id)
    .forEach((r, idx) => {
      stmts.push(access.db.prepare('UPDATE applications SET position = ? WHERE id = ?').bind(idx, r.id));
    });
  await access.db.batch(stmts);

  const stageRow = await access.db
    .prepare('SELECT label FROM pipeline_stages WHERE workspace_id = ? AND key = ?')
    .bind(access.workspaceId, app.stage_key)
    .first<{ label: string }>();
  await logSystem(
    access.db,
    access.workspaceId,
    app.candidate_id,
    app.id,
    `Đã loại ở vòng ${stageRow?.label ?? app.stage_key}. Lý do: ${reason}`,
    access.userId,
    now,
  );

  return { item: await loadCardById(access.db, access.workspaceId, app.id, false) };
}

export async function restoreApplication(access: Access, rawId: string) {
  if (!can(access.role, 'pipeline.move')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được chuyển vòng.');
  }
  const appId = parseId(rawId, APP_NOT_FOUND);
  await assertApplicationVisible(access, appId);

  const app = await access.db
    .prepare('SELECT id, candidate_id, stage_key, status FROM applications WHERE id = ? AND workspace_id = ?')
    .bind(appId, access.workspaceId)
    .first<{ id: number; candidate_id: number; stage_key: string; status: string }>();
  if (!app) throw new BusinessError(404, APP_NOT_FOUND);
  if (app.status === 'active') throw new BusinessError(409, 'Ứng viên đang được xét.');

  const now = new Date().toISOString();
  await access.db.batch([
    access.db
      .prepare("UPDATE applications SET position = position + 1 WHERE workspace_id = ? AND stage_key = ? AND status = 'active'")
      .bind(access.workspaceId, app.stage_key),
    access.db
      .prepare("UPDATE applications SET status = 'active', position = 0, rejected_at = NULL, reject_reason = NULL, updated_at = ? WHERE id = ?")
      .bind(now, app.id),
  ]);

  const stageRow = await access.db
    .prepare('SELECT label FROM pipeline_stages WHERE workspace_id = ? AND key = ?')
    .bind(access.workspaceId, app.stage_key)
    .first<{ label: string }>();
  await logSystem(
    access.db,
    access.workspaceId,
    app.candidate_id,
    app.id,
    `Khôi phục về vòng ${stageRow?.label ?? app.stage_key}`,
    access.userId,
    now,
  );

  return { item: await loadCardById(access.db, access.workspaceId, app.id, true) };
}

export async function markSeen(access: Access, rawId: string) {
  const appId = parseId(rawId, APP_NOT_FOUND);
  await assertApplicationVisible(access, appId);
  await access.db
    .prepare('UPDATE applications SET seen_at = COALESCE(seen_at, ?) WHERE id = ? AND workspace_id = ?')
    .bind(new Date().toISOString(), appId, access.workspaceId)
    .run();
  return { ok: true };
}

export async function getCandidateDetail(access: Access, rawId: string) {
  const candidateId = parseId(rawId, CAND_NOT_FOUND);
  await assertCandidateVisible(access, candidateId);

  const cand = await access.db
    .prepare('SELECT * FROM candidates WHERE id = ? AND workspace_id = ?')
    .bind(candidateId, access.workspaceId)
    .first<{
      id: number;
      full_name: string;
      email: string | null;
      phone: string | null;
      location: string | null;
      headline: string | null;
      source: string;
      source_note: string | null;
      primary_file_id: number | null;
      created_at: string;
    }>();
  if (!cand) throw new BusinessError(404, CAND_NOT_FOUND);

  // Mark unseen applications as seen when opened
  await access.db
    .prepare('UPDATE applications SET seen_at = COALESCE(seen_at, ?) WHERE candidate_id = ? AND workspace_id = ?')
    .bind(new Date().toISOString(), candidateId, access.workspaceId)
    .run();

  const { results: labels } = await access.db
    .prepare(
      `SELECT l.id, l.name, l.color
       FROM candidate_labels cl
       JOIN labels l ON l.id = cl.label_id
       WHERE cl.candidate_id = ?
       ORDER BY l.name COLLATE NOCASE`,
    )
    .bind(candidateId)
    .all<{ id: number; name: string; color: string }>();

  const { results: applications } = await access.db
    .prepare(
      `SELECT a.id, a.job_id AS jobId, j.title AS jobTitle, d.name AS departmentName, d.color AS departmentColor,
              a.stage_key AS stageKey, ps.label AS stageLabel, a.status, a.rejected_at AS rejectedAt,
              a.reject_reason AS rejectReason, a.hired_at AS hiredAt, a.employee_id AS employeeId,
              a.cover_letter AS coverLetter, a.applied_at AS appliedAt
       FROM applications a
       JOIN jobs j ON j.id = a.job_id
       JOIN departments d ON d.id = j.department_id
       JOIN pipeline_stages ps ON ps.workspace_id = a.workspace_id AND ps.key = a.stage_key
       WHERE a.candidate_id = ? AND a.workspace_id = ?
       ORDER BY a.applied_at DESC`,
    )
    .bind(candidateId, access.workspaceId)
    .all<{
      id: number;
      jobId: number;
      jobTitle: string;
      departmentName: string;
      departmentColor: string;
      stageKey: string;
      stageLabel: string;
      status: string;
      rejectedAt: string | null;
      rejectReason: string | null;
      hiredAt: string | null;
      employeeId: number | null;
      coverLetter: string | null;
      appliedAt: string;
    }>();

  const files = await listByOwner(access.db, access.workspaceId, 'candidate', candidateId);

  return {
    id: cand.id,
    fullName: cand.full_name,
    email: cand.email,
    phone: cand.phone,
    location: cand.location,
    headline: cand.headline,
    source: cand.source,
    sourceNote: cand.source_note,
    primaryFileId: cand.primary_file_id,
    createdAt: cand.created_at,
    labels,
    applications,
    files,
  };
}

export async function createCandidate(access: Access, parse: () => CreateCandidateInput) {
  if (!can(access.role, 'candidate.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được thêm ứng viên.');
  }
  const input = parse();
  const job = await access.db
    .prepare('SELECT id, title FROM jobs WHERE id = ? AND workspace_id = ?')
    .bind(input.jobId, access.workspaceId)
    .first<{ id: number; title: string }>();
  if (!job) throw new BusinessError(404, 'Không tìm thấy tin tuyển dụng này.');

  let candidateId = input.existingCandidateId ?? null;
  const now = new Date().toISOString();

  if (candidateId === null && input.email) {
    const existing = await access.db
      .prepare('SELECT id, full_name FROM candidates WHERE workspace_id = ? AND lower(email) = lower(?)')
      .bind(access.workspaceId, input.email)
      .first<{ id: number; full_name: string }>();
    if (existing) {
      throw new BusinessError(
        409,
        `Email này thuộc ứng viên ${existing.full_name}.`,
        'duplicate-email',
      );
    }
  }

  if (candidateId === null) {
    const res = await access.db
      .prepare(
        `INSERT INTO candidates (workspace_id, full_name, email, phone, location, headline, source, source_note, last_activity_at, created_by, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .bind(
        access.workspaceId,
        input.fullName,
        input.email ?? null,
        input.phone ?? null,
        input.location ?? null,
        input.headline ?? null,
        input.source,
        input.sourceNote ?? null,
        now,
        access.userId,
        now,
        now,
      )
      .run();
    candidateId = res.meta.last_row_id;

    if (input.labelIds.length > 0) {
      for (const lid of new Set(input.labelIds)) {
        const lbl = await labelsRepo.findLabel(access.db, access.workspaceId, lid);
        if (lbl) {
          await access.db
            .prepare('INSERT OR IGNORE INTO candidate_labels (candidate_id, label_id) VALUES (?, ?)')
            .bind(candidateId, lid)
            .run();
        }
      }
    }
  } else {
    const dup = await access.db
      .prepare('SELECT 1 FROM applications WHERE candidate_id = ? AND job_id = ?')
      .bind(candidateId, job.id)
      .first();
    if (dup) throw new BusinessError(409, `Ứng viên này đã ứng tuyển tin ${job.title}.`);
  }

  const [, appRes] = await access.db.batch([
    access.db
      .prepare("UPDATE applications SET position = position + 1 WHERE workspace_id = ? AND stage_key = 'applied' AND status = 'active'")
      .bind(access.workspaceId),
    access.db
      .prepare(
        `INSERT INTO applications (workspace_id, candidate_id, job_id, stage_key, position, status, stage_changed_at, seen_at, applied_at, updated_at)
         VALUES (?, ?, ?, 'applied', 0, 'active', ?, ?, ?, ?)`,
      )
      .bind(access.workspaceId, candidateId, job.id, now, now, now, now),
  ]);

  await logSystem(
    access.db,
    access.workspaceId,
    candidateId,
    appRes.meta.last_row_id,
    `Thêm hồ sơ ứng tuyển vào ${job.title}.`,
    access.userId,
    now,
  );

  return { candidateId, applicationId: appRes.meta.last_row_id };
}

export async function updateCandidate(access: Access, rawId: string, parse: () => UpdateCandidateInput) {
  if (!can(access.role, 'candidate.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được sửa ứng viên.');
  }
  const candidateId = parseId(rawId, CAND_NOT_FOUND);
  const input = parse();
  if (input.email) {
    const dup = await access.db
      .prepare('SELECT 1 FROM candidates WHERE workspace_id = ? AND lower(email) = lower(?) AND id <> ?')
      .bind(access.workspaceId, input.email, candidateId)
      .first();
    if (dup) throw new BusinessError(409, 'Email này đã thuộc về một ứng viên khác.');
  }
  const res = await access.db
    .prepare(
      `UPDATE candidates
       SET full_name = ?, email = ?, phone = ?, location = ?, headline = ?, source = ?, source_note = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
    )
    .bind(
      input.fullName,
      input.email ?? null,
      input.phone ?? null,
      input.location ?? null,
      input.headline ?? null,
      input.source,
      input.sourceNote ?? null,
      new Date().toISOString(),
      access.workspaceId,
      candidateId,
    )
    .run();
  if (res.meta.changes === 0) throw new BusinessError(404, CAND_NOT_FOUND);
  return getCandidateDetail(access, String(candidateId));
}

export async function deleteCandidate(access: Access, rawId: string) {
  if (!can(access.role, 'settings.manage')) {
    throw new BusinessError(403, 'Chỉ Quản trị được xoá ứng viên.');
  }
  const candidateId = parseId(rawId, CAND_NOT_FOUND);
  const files = await access.db
    .prepare("SELECT * FROM documents WHERE workspace_id = ? AND owner_type = 'candidate' AND owner_id = ?")
    .bind(access.workspaceId, candidateId)
    .all<{
      id: number;
      r2_key: string;
      owner_type: 'candidate';
      owner_id: number | null;
      workspace_id: number | null;
      title: string | null;
      uploaded_by: number | null;
      content_type: string;
      size_bytes: number;
      original_name: string;
      created_at: string;
    }>();

  const res = await access.db
    .prepare('DELETE FROM candidates WHERE workspace_id = ? AND id = ?')
    .bind(access.workspaceId, candidateId)
    .run();
  if (res.meta.changes === 0) throw new BusinessError(404, CAND_NOT_FOUND);

  if (files.results.length > 0) {
    await removeFiles(
      access.db,
      access.files,
      files.results.map((r) => ({
        id: r.id,
        r2Key: r.r2_key,
        ownerType: r.owner_type,
        ownerId: r.owner_id,
        workspaceId: r.workspace_id,
        title: r.title,
        uploadedBy: r.uploaded_by,
        contentType: r.content_type,
        sizeBytes: r.size_bytes,
        originalName: r.original_name,
        createdAt: r.created_at,
      })),
    );
  }
}

export async function setCandidateLabels(access: Access, rawId: string, parse: () => CandidateLabelsInput) {
  if (!can(access.role, 'candidate.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được gắn nhãn.');
  }
  const candidateId = parseId(rawId, CAND_NOT_FOUND);
  await assertCandidateVisible(access, candidateId);
  const { labelIds } = parse();
  const stmts: D1PreparedStatement[] = [
    access.db.prepare('DELETE FROM candidate_labels WHERE candidate_id = ?').bind(candidateId),
  ];
  for (const lid of new Set(labelIds)) {
    const lbl = await labelsRepo.findLabel(access.db, access.workspaceId, lid);
    if (lbl) {
      stmts.push(access.db.prepare('INSERT INTO candidate_labels (candidate_id, label_id) VALUES (?, ?)').bind(candidateId, lid));
    }
  }
  await access.db.batch(stmts);
  return { ok: true };
}

export async function addApplicationToCandidate(access: Access, rawId: string, parse: () => AddApplicationInput) {
  if (!can(access.role, 'candidate.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được thêm hồ sơ.');
  }
  const candidateId = parseId(rawId, CAND_NOT_FOUND);
  await assertCandidateVisible(access, candidateId);
  const { jobId, stageKey } = parse();
  const job = await access.db
    .prepare('SELECT id, title FROM jobs WHERE id = ? AND workspace_id = ?')
    .bind(jobId, access.workspaceId)
    .first<{ id: number; title: string }>();
  if (!job) throw new BusinessError(404, 'Không tìm thấy tin tuyển dụng này.');

  const dup = await access.db
    .prepare('SELECT 1 FROM applications WHERE candidate_id = ? AND job_id = ?')
    .bind(candidateId, jobId)
    .first();
  if (dup) throw new BusinessError(409, `Ứng viên này đã ứng tuyển tin ${job.title}.`);

  const now = new Date().toISOString();
  const [, appRes] = await access.db.batch([
    access.db
      .prepare("UPDATE applications SET position = position + 1 WHERE workspace_id = ? AND stage_key = ? AND status = 'active'")
      .bind(access.workspaceId, stageKey),
    access.db
      .prepare(
        `INSERT INTO applications (workspace_id, candidate_id, job_id, stage_key, position, status, stage_changed_at, seen_at, applied_at, updated_at)
         VALUES (?, ?, ?, ?, 0, 'active', ?, ?, ?, ?)`,
      )
      .bind(access.workspaceId, candidateId, jobId, stageKey, now, now, now, now),
  ]);
  await logSystem(access.db, access.workspaceId, candidateId, appRes.meta.last_row_id, `Thêm vào tin ${job.title}.`, access.userId, now);
  return { applicationId: appRes.meta.last_row_id };
}

export async function uploadCandidateFile(
  access: Access,
  rawId: string,
  request: Request,
  parseBody: () => Promise<Record<string, string | File | (string | File)[]>>,
) {
  if (!can(access.role, 'candidate.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được tải CV.');
  }
  const candidateId = parseId(rawId, CAND_NOT_FOUND);
  await assertCandidateVisible(access, candidateId);
  const up = await readDocumentUpload(request, parseBody, 'candidate');
  const info = await storeDocument(access.db, access.files, {
    workspaceId: access.workspaceId,
    ownerType: 'candidate',
    ownerId: candidateId,
    title: up.originalName,
    uploadedBy: access.userId,
    bytes: up.bytes,
    contentType: up.contentType,
    originalName: up.originalName,
  });
  await access.db
    .prepare('UPDATE candidates SET primary_file_id = ?, updated_at = ? WHERE id = ?')
    .bind(info.id, new Date().toISOString(), candidateId)
    .run();
  await logSystem(access.db, access.workspaceId, candidateId, null, `Tải lên CV: ${up.originalName}`, access.userId);
  return info;
}
