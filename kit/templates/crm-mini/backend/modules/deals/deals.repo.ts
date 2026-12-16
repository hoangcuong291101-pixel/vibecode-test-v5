import { avatarUrl } from '../auth/index';
import { normalizeVietnamese } from '../../core/utils/vietnamese';
import type { StageKind } from './deals.schema';

export type StageDto = {
  id: number;
  name: string;
  kind: StageKind;
  position: number;
};

export type DealDto = {
  id: number;
  contactId: number;
  contactName: string;
  contactCompany: string;
  stageId: number;
  stageName: string;
  stageKind: StageKind;
  title: string;
  value: number;
  expectedCloseDate: string;
  note: string;
  position: number;
  ownerId: number;
  ownerName: string;
  ownerAvatarUrl: string | null;
  closedAt: string | null;
  createdAt: string;
  updatedAt: string;
};

export type BoardColumnDto = StageDto & {
  count: number;
  totalValue: number;
  deals: DealDto[];
};

export type DealCommentDto = {
  id: number;
  dealId: number;
  authorId: number;
  authorName: string;
  authorAvatarUrl: string | null;
  content: string;
  createdAt: string;
  updatedAt: string;
};

type DealRow = {
  id: number;
  contact_id: number;
  contact_name: string;
  contact_company: string;
  stage_id: number;
  stage_name: string;
  stage_kind: StageKind;
  title: string;
  value: number;
  expected_close_date: string;
  note: string;
  position: number;
  owner_id: number;
  owner_name: string;
  owner_avatar_file_id: number | null;
  closed_at: string | null;
  created_at: string;
  updated_at: string;
};

type CommentRow = {
  id: number;
  deal_id: number;
  author_id: number;
  author_name: string;
  author_avatar_file_id: number | null;
  content: string;
  created_at: string;
  updated_at: string;
};

const DEFAULT_STAGES: Array<{ name: string; kind: StageKind; position: number }> = [
  { name: 'Mới', kind: 'open', position: 0 },
  { name: 'Đã liên hệ', kind: 'open', position: 1 },
  { name: 'Báo giá', kind: 'open', position: 2 },
  { name: 'Thương lượng', kind: 'open', position: 3 },
  { name: 'Thắng', kind: 'won', position: 4 },
  { name: 'Thua', kind: 'lost', position: 5 },
];

const DEAL_SELECT = `
  SELECT d.id, d.contact_id, c.name AS contact_name, c.company AS contact_company,
    d.stage_id, s.name AS stage_name, s.kind AS stage_kind,
    d.title, d.value, d.expected_close_date, d.note, d.position,
    d.owner_id, u.display_name AS owner_name, u.avatar_file_id AS owner_avatar_file_id,
    d.closed_at, d.created_at, d.updated_at
  FROM deals d
  JOIN contacts c ON c.id = d.contact_id
  JOIN deal_stages s ON s.id = d.stage_id
  JOIN users u ON u.id = d.owner_id
`;

function toDealDto(row: DealRow): DealDto {
  return {
    id: row.id,
    contactId: row.contact_id,
    contactName: row.contact_name,
    contactCompany: row.contact_company,
    stageId: row.stage_id,
    stageName: row.stage_name,
    stageKind: row.stage_kind,
    title: row.title,
    value: row.value,
    expectedCloseDate: row.expected_close_date,
    note: row.note,
    position: row.position,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    ownerAvatarUrl: avatarUrl(row.owner_id, row.owner_avatar_file_id),
    closedAt: row.closed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toCommentDto(row: CommentRow): DealCommentDto {
  return {
    id: row.id,
    dealId: row.deal_id,
    authorId: row.author_id,
    authorName: row.author_name,
    authorAvatarUrl: avatarUrl(row.author_id, row.author_avatar_file_id),
    content: row.content,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function ensureDefaultStages(db: D1Database, workspaceId: number): Promise<StageDto[]> {
  const { results } = await db
    .prepare('SELECT id, name, kind, position FROM deal_stages WHERE workspace_id = ? ORDER BY position ASC, id ASC')
    .bind(workspaceId)
    .all<StageDto>();
  if (results.length > 0) return results;

  const now = new Date().toISOString();
  const stmt = db.prepare('INSERT INTO deal_stages (workspace_id, name, kind, position, created_at) VALUES (?, ?, ?, ?, ?)');
  await db.batch(DEFAULT_STAGES.map((s) => stmt.bind(workspaceId, s.name, s.kind, s.position, now)));

  const created = await db
    .prepare('SELECT id, name, kind, position FROM deal_stages WHERE workspace_id = ? ORDER BY position ASC, id ASC')
    .bind(workspaceId)
    .all<StageDto>();
  return created.results;
}

export async function getStageById(db: D1Database, workspaceId: number, stageId: number): Promise<StageDto | null> {
  await ensureDefaultStages(db, workspaceId);
  return (
    (await db
      .prepare('SELECT id, name, kind, position FROM deal_stages WHERE workspace_id = ? AND id = ?')
      .bind(workspaceId, stageId)
      .first<StageDto>()) ?? null
  );
}

export async function createOpenStage(db: D1Database, workspaceId: number, name: string): Promise<StageDto> {
  const stages = await ensureDefaultStages(db, workspaceId);
  const openCount = stages.filter((s) => s.kind === 'open').length;
  const now = new Date().toISOString();
  const res = await db
    .prepare("INSERT INTO deal_stages (workspace_id, name, kind, position, created_at) VALUES (?, ?, 'open', ?, ?)")
    .bind(workspaceId, name, openCount, now)
    .run();
  const newId = Number(res.meta.last_row_id);
  // Đẩy won/lost xuống sau giai đoạn mở mới
  const closedStages = stages.filter((s) => s.kind !== 'open');
  if (closedStages.length > 0) {
    const upd = db.prepare('UPDATE deal_stages SET position = ? WHERE workspace_id = ? AND id = ?');
    await db.batch(closedStages.map((s, idx) => upd.bind(openCount + 1 + idx, workspaceId, s.id)));
  }
  return { id: newId, name, kind: 'open', position: openCount };
}

export async function renameStage(db: D1Database, workspaceId: number, stageId: number, name: string): Promise<StageDto> {
  await db.prepare('UPDATE deal_stages SET name = ? WHERE workspace_id = ? AND id = ?').bind(name, workspaceId, stageId).run();
  const updated = await getStageById(db, workspaceId, stageId);
  if (!updated) throw new Error('Không tìm thấy giai đoạn.');
  return updated;
}

export async function countDealsInStage(db: D1Database, workspaceId: number, stageId: number): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS total FROM deals WHERE workspace_id = ? AND stage_id = ?')
    .bind(workspaceId, stageId)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

export async function deleteStage(db: D1Database, workspaceId: number, stageId: number): Promise<void> {
  await db.prepare('DELETE FROM deal_stages WHERE workspace_id = ? AND id = ?').bind(workspaceId, stageId).run();
}

export async function reorderOpenStages(db: D1Database, workspaceId: number, openStageIds: number[]): Promise<StageDto[]> {
  const stages = await ensureDefaultStages(db, workspaceId);
  const closed = stages.filter((s) => s.kind !== 'open');
  const upd = db.prepare('UPDATE deal_stages SET position = ? WHERE workspace_id = ? AND id = ?');
  const ops = [
    ...openStageIds.map((id, idx) => upd.bind(idx, workspaceId, id)),
    ...closed.map((s, idx) => upd.bind(openStageIds.length + idx, workspaceId, s.id)),
  ];
  if (ops.length > 0) await db.batch(ops);
  return ensureDefaultStages(db, workspaceId);
}

export async function getContactInfo(
  db: D1Database,
  workspaceId: number,
  contactId: number,
): Promise<{ id: number; name: string; company: string } | null> {
  return (
    (await db
      .prepare('SELECT id, name, company FROM contacts WHERE workspace_id = ? AND id = ?')
      .bind(workspaceId, contactId)
      .first<{ id: number; name: string; company: string }>()) ?? null
  );
}

export async function isWorkspaceMember(db: D1Database, workspaceId: number, userId: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS ok FROM workspace_members WHERE workspace_id = ? AND user_id = ?')
    .bind(workspaceId, userId)
    .first<{ ok: number }>();
  return Boolean(row);
}

export async function getDealById(db: D1Database, workspaceId: number, dealId: number): Promise<DealDto | null> {
  const row = await db
    .prepare(`${DEAL_SELECT} WHERE d.workspace_id = ? AND d.id = ?`)
    .bind(workspaceId, dealId)
    .first<DealRow>();
  return row ? toDealDto(row) : null;
}

export async function listBoard(
  db: D1Database,
  workspaceId: number,
  filters: { q?: string; ownerId?: number },
): Promise<BoardColumnDto[]> {
  const stages = await ensureDefaultStages(db, workspaceId);
  const conditions = ['d.workspace_id = ?'];
  const params: (string | number)[] = [workspaceId];

  if (filters.ownerId) {
    conditions.push('d.owner_id = ?');
    params.push(filters.ownerId);
  }
  if (filters.q) {
    const norm = normalizeVietnamese(filters.q);
    if (norm) {
      conditions.push('instr(d.search_text, ?) > 0');
      params.push(norm);
    }
  }

  const where = conditions.join(' AND ');
  const { results } = await db
    .prepare(`${DEAL_SELECT} WHERE ${where} ORDER BY d.position ASC, d.id DESC`) // sql-safe: static clauses with ? params
    .bind(...params)
    .all<DealRow>();

  const dealsByStage = new Map<number, DealDto[]>();
  for (const row of results) {
    const list = dealsByStage.get(row.stage_id) ?? [];
    list.push(toDealDto(row));
    dealsByStage.set(row.stage_id, list);
  }

  return stages.map((st) => {
    const deals = dealsByStage.get(st.id) ?? [];
    const totalValue = deals.reduce((sum, d) => sum + d.value, 0);
    return { ...st, count: deals.length, totalValue, deals };
  });
}

export async function listDealsByContact(db: D1Database, workspaceId: number, contactId: number): Promise<DealDto[]> {
  const { results } = await db
    .prepare(`${DEAL_SELECT} WHERE d.workspace_id = ? AND d.contact_id = ? ORDER BY d.updated_at DESC, d.id DESC`)
    .bind(workspaceId, contactId)
    .all<DealRow>();
  return results.map(toDealDto);
}

export async function createDeal(
  db: D1Database,
  workspaceId: number,
  createdBy: number,
  data: {
    contactId: number;
    contactName: string;
    stageId: number;
    stageKind: StageKind;
    title: string;
    value: number;
    expectedCloseDate: string;
    note: string;
    ownerId: number;
  },
): Promise<DealDto> {
  const now = new Date().toISOString();
  const closedAt = data.stageKind === 'open' ? null : now;
  const searchText = normalizeVietnamese(`${data.title} ${data.contactName}`);
  const maxRow = await db
    .prepare('SELECT COALESCE(MAX(position), -1) AS max_pos FROM deals WHERE workspace_id = ? AND stage_id = ?')
    .bind(workspaceId, data.stageId)
    .first<{ max_pos: number }>();
  const position = (maxRow?.max_pos ?? -1) + 1;

  const res = await db
    .prepare(
      `INSERT INTO deals (workspace_id, contact_id, stage_id, title, value, expected_close_date, note, position, owner_id, closed_at, search_text, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      workspaceId,
      data.contactId,
      data.stageId,
      data.title,
      data.value,
      data.expectedCloseDate,
      data.note,
      position,
      data.ownerId,
      closedAt,
      searchText,
      createdBy,
      now,
      now,
    )
    .run();
  const created = await getDealById(db, workspaceId, Number(res.meta.last_row_id));
  if (!created) throw new Error('Không thể đọc cơ hội vừa tạo.');
  return created;
}

export async function updateDeal(
  db: D1Database,
  workspaceId: number,
  dealId: number,
  current: DealDto,
  nextContactName: string,
  patch: { contactId?: number; title?: string; value?: number; expectedCloseDate?: string; note?: string; ownerId?: number },
): Promise<DealDto> {
  const next = {
    contactId: patch.contactId ?? current.contactId,
    title: patch.title ?? current.title,
    value: patch.value ?? current.value,
    expectedCloseDate: patch.expectedCloseDate ?? current.expectedCloseDate,
    note: patch.note ?? current.note,
    ownerId: patch.ownerId ?? current.ownerId,
  };
  const now = new Date().toISOString();
  const searchText = normalizeVietnamese(`${next.title} ${nextContactName}`);
  await db
    .prepare(
      `UPDATE deals
       SET contact_id = ?, title = ?, value = ?, expected_close_date = ?, note = ?, owner_id = ?, search_text = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
    )
    .bind(next.contactId, next.title, next.value, next.expectedCloseDate, next.note, next.ownerId, searchText, now, workspaceId, dealId)
    .run();
  const updated = await getDealById(db, workspaceId, dealId);
  if (!updated) throw new Error('Không thể đọc cơ hội vừa cập nhật.');
  return updated;
}

export async function moveDeal(
  db: D1Database,
  workspaceId: number,
  deal: DealDto,
  targetStage: StageDto,
  targetPosition: number,
): Promise<DealDto> {
  const now = new Date().toISOString();
  const closedAt = targetStage.kind === 'open' ? null : (deal.closedAt ?? now);

  const { results: targetRows } = await db
    .prepare('SELECT id FROM deals WHERE workspace_id = ? AND stage_id = ? AND id != ? ORDER BY position ASC, id DESC')
    .bind(workspaceId, targetStage.id, deal.id)
    .all<{ id: number }>();

  const targetIds = targetRows.map((r) => r.id);
  const clampedPos = Math.max(0, Math.min(targetPosition, targetIds.length));
  targetIds.splice(clampedPos, 0, deal.id);

  const updOther = db.prepare('UPDATE deals SET position = ? WHERE workspace_id = ? AND id = ?');
  const updMoved = db.prepare('UPDATE deals SET stage_id = ?, position = ?, closed_at = ?, updated_at = ? WHERE workspace_id = ? AND id = ?');

  const ops = targetIds.map((id, idx) =>
    id === deal.id ? updMoved.bind(targetStage.id, idx, closedAt, now, workspaceId, id) : updOther.bind(idx, workspaceId, id),
  );

  if (deal.stageId !== targetStage.id) {
    const { results: sourceRows } = await db
      .prepare('SELECT id FROM deals WHERE workspace_id = ? AND stage_id = ? AND id != ? ORDER BY position ASC, id DESC')
      .bind(workspaceId, deal.stageId, deal.id)
      .all<{ id: number }>();
    sourceRows.forEach((r, idx) => {
      ops.push(updOther.bind(idx, workspaceId, r.id));
    });
  }

  await db.batch(ops);
  const moved = await getDealById(db, workspaceId, deal.id);
  if (!moved) throw new Error('Không thể đọc cơ hội sau khi di chuyển.');
  return moved;
}

export async function deleteDeal(db: D1Database, workspaceId: number, dealId: number): Promise<void> {
  await db.prepare('DELETE FROM deals WHERE workspace_id = ? AND id = ?').bind(workspaceId, dealId).run();
}

export async function listDealComments(db: D1Database, workspaceId: number, dealId: number): Promise<DealCommentDto[]> {
  const { results } = await db
    .prepare(
      `SELECT c.id, c.deal_id, c.author_id, u.display_name AS author_name, u.avatar_file_id AS author_avatar_file_id,
         c.content, c.created_at, c.updated_at
       FROM deal_comments c
       JOIN users u ON u.id = c.author_id
       WHERE c.workspace_id = ? AND c.deal_id = ?
       ORDER BY c.id ASC`,
    )
    .bind(workspaceId, dealId)
    .all<CommentRow>();
  return results.map(toCommentDto);
}

export async function getDealCommentById(
  db: D1Database,
  workspaceId: number,
  dealId: number,
  commentId: number,
): Promise<DealCommentDto | null> {
  const row = await db
    .prepare(
      `SELECT c.id, c.deal_id, c.author_id, u.display_name AS author_name, u.avatar_file_id AS author_avatar_file_id,
         c.content, c.created_at, c.updated_at
       FROM deal_comments c
       JOIN users u ON u.id = c.author_id
       WHERE c.workspace_id = ? AND c.deal_id = ? AND c.id = ?`,
    )
    .bind(workspaceId, dealId, commentId)
    .first<CommentRow>();
  return row ? toCommentDto(row) : null;
}

export async function createDealComment(
  db: D1Database,
  workspaceId: number,
  dealId: number,
  authorId: number,
  content: string,
): Promise<DealCommentDto> {
  const now = new Date().toISOString();
  const res = await db
    .prepare('INSERT INTO deal_comments (workspace_id, deal_id, author_id, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)')
    .bind(workspaceId, dealId, authorId, content, now, now)
    .run();
  const created = await getDealCommentById(db, workspaceId, dealId, Number(res.meta.last_row_id));
  if (!created) throw new Error('Không thể đọc bình luận vừa tạo.');
  return created;
}

export async function updateDealComment(
  db: D1Database,
  workspaceId: number,
  dealId: number,
  commentId: number,
  content: string,
): Promise<DealCommentDto> {
  const now = new Date().toISOString();
  await db
    .prepare('UPDATE deal_comments SET content = ?, updated_at = ? WHERE workspace_id = ? AND deal_id = ? AND id = ?')
    .bind(content, now, workspaceId, dealId, commentId)
    .run();
  const updated = await getDealCommentById(db, workspaceId, dealId, commentId);
  if (!updated) throw new Error('Không thể đọc bình luận vừa cập nhật.');
  return updated;
}

export async function deleteDealComment(db: D1Database, workspaceId: number, dealId: number, commentId: number): Promise<void> {
  await db.prepare('DELETE FROM deal_comments WHERE workspace_id = ? AND deal_id = ? AND id = ?').bind(workspaceId, dealId, commentId).run();
}
