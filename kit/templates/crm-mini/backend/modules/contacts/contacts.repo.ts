import { avatarUrl } from '../auth/index';
import { normalizeVietnamese } from '../../core/utils/vietnamese';
import type { ContactType, NoteType } from './contacts.schema';

export type LabelDto = {
  id: number;
  name: string;
  color: string;
};

export type ContactDto = {
  id: number;
  type: ContactType;
  name: string;
  company: string;
  phone: string;
  email: string;
  ownerId: number;
  ownerName: string;
  ownerAvatarUrl: string | null;
  ownerLeft: boolean;
  labels: LabelDto[];
  createdAt: string;
  updatedAt: string;
};

export type ContactNoteDto = {
  id: number;
  contactId: number;
  type: NoteType;
  content: string;
  notedAt: string;
  authorId: number;
  authorName: string;
  authorAvatarUrl: string | null;
  createdAt: string;
  updatedAt: string;
};

type ContactRow = {
  id: number;
  type: ContactType;
  name: string;
  company: string;
  phone: string;
  email: string;
  owner_id: number;
  owner_name: string;
  owner_avatar_file_id: number | null;
  is_member: number;
  created_at: string;
  updated_at: string;
};

type LabelLinkRow = {
  contact_id: number;
  id: number;
  name: string;
  color: string;
};

type NoteRow = {
  id: number;
  contact_id: number;
  type: NoteType;
  content: string;
  noted_at: string;
  author_id: number;
  author_name: string;
  author_avatar_file_id: number | null;
  created_at: string;
  updated_at: string;
};

const CONTACT_SELECT = `
  SELECT c.id, c.type, c.name, c.company, c.phone, c.email, c.owner_id,
    u.display_name AS owner_name, u.avatar_file_id AS owner_avatar_file_id,
    CASE WHEN wm.user_id IS NOT NULL THEN 1 ELSE 0 END AS is_member,
    c.created_at, c.updated_at
  FROM contacts c
  JOIN users u ON u.id = c.owner_id
  LEFT JOIN workspace_members wm ON wm.workspace_id = c.workspace_id AND wm.user_id = c.owner_id
`;

function buildSearchText(fields: { name: string; company: string; phone: string; email: string }): string {
  return normalizeVietnamese(`${fields.name} ${fields.company} ${fields.phone} ${fields.email}`);
}

function toContactDto(row: ContactRow, labels: LabelDto[]): ContactDto {
  return {
    id: row.id,
    type: row.type,
    name: row.name,
    company: row.company,
    phone: row.phone,
    email: row.email,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    ownerAvatarUrl: avatarUrl(row.owner_id, row.owner_avatar_file_id),
    ownerLeft: row.is_member === 0,
    labels,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toNoteDto(row: NoteRow): ContactNoteDto {
  return {
    id: row.id,
    contactId: row.contact_id,
    type: row.type,
    content: row.content,
    notedAt: row.noted_at,
    authorId: row.author_id,
    authorName: row.author_name,
    authorAvatarUrl: avatarUrl(row.author_id, row.author_avatar_file_id),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function isWorkspaceMember(db: D1Database, workspaceId: number, userId: number): Promise<boolean> {
  const row = await db
    .prepare('SELECT 1 AS ok FROM workspace_members WHERE workspace_id = ? AND user_id = ?')
    .bind(workspaceId, userId)
    .first<{ ok: number }>();
  return Boolean(row);
}

async function fetchLabelsForContacts(db: D1Database, contactIds: number[]): Promise<Map<number, LabelDto[]>> {
  const map = new Map<number, LabelDto[]>();
  if (contactIds.length === 0) return map;
  const placeholders = contactIds.map(() => '?').join(',');
  const { results } = await db
    .prepare(
      `SELECT cl.contact_id, l.id, l.name, l.color
       FROM contact_label_links cl
       JOIN contact_labels l ON l.id = cl.label_id
       WHERE cl.contact_id IN (${placeholders})
       ORDER BY l.id ASC`,
    )
    .bind(...contactIds)
    .all<LabelLinkRow>();

  for (const row of results) {
    const list = map.get(row.contact_id) ?? [];
    list.push({ id: row.id, name: row.name, color: row.color });
    map.set(row.contact_id, list);
  }
  return map;
}

export async function listContacts(
  db: D1Database,
  workspaceId: number,
  filters: { q?: string; type?: ContactType; labelId?: number; ownerId?: number; page: number; limit: number },
): Promise<{ items: ContactDto[]; total: number; page: number; limit: number }> {
  const conditions = ['c.workspace_id = ?'];
  const params: (string | number)[] = [workspaceId];

  if (filters.type) {
    conditions.push('c.type = ?');
    params.push(filters.type);
  }
  if (filters.ownerId) {
    conditions.push('c.owner_id = ?');
    params.push(filters.ownerId);
  }
  if (filters.labelId) {
    conditions.push('EXISTS (SELECT 1 FROM contact_label_links cl WHERE cl.contact_id = c.id AND cl.label_id = ?)');
    params.push(filters.labelId);
  }
  if (filters.q) {
    const norm = normalizeVietnamese(filters.q);
    if (norm) {
      conditions.push('instr(c.search_text, ?) > 0');
      params.push(norm);
    }
  }

  const where = conditions.join(' AND ');
  const countRow = await db
    .prepare(`SELECT COUNT(*) AS total FROM contacts c WHERE ${where}`) // sql-safe: static clauses with ? params
    .bind(...params)
    .first<{ total: number }>();

  const offset = (filters.page - 1) * filters.limit;
  const { results } = await db
    .prepare(`${CONTACT_SELECT} WHERE ${where} ORDER BY c.updated_at DESC, c.id DESC LIMIT ? OFFSET ?`) // sql-safe: static clauses with ? params
    .bind(...params, filters.limit, offset)
    .all<ContactRow>();

  const labelMap = await fetchLabelsForContacts(
    db,
    results.map((r) => r.id),
  );
  return {
    items: results.map((r) => toContactDto(r, labelMap.get(r.id) ?? [])),
    total: countRow?.total ?? 0,
    page: filters.page,
    limit: filters.limit,
  };
}

export async function getContactById(db: D1Database, workspaceId: number, contactId: number): Promise<ContactDto | null> {
  const row = await db
    .prepare(`${CONTACT_SELECT} WHERE c.workspace_id = ? AND c.id = ?`)
    .bind(workspaceId, contactId)
    .first<ContactRow>();
  if (!row) return null;
  const labelMap = await fetchLabelsForContacts(db, [row.id]);
  return toContactDto(row, labelMap.get(row.id) ?? []);
}

async function replaceContactLabels(db: D1Database, workspaceId: number, contactId: number, labelIds: number[]): Promise<void> {
  await db.prepare('DELETE FROM contact_label_links WHERE contact_id = ?').bind(contactId).run();
  if (labelIds.length === 0) return;
  const uniqueIds = [...new Set(labelIds)];
  const placeholders = uniqueIds.map(() => '?').join(',');
  const { results } = await db
    .prepare(`SELECT id FROM contact_labels WHERE workspace_id = ? AND id IN (${placeholders})`) // sql-safe: fixed ? tokens
    .bind(workspaceId, ...uniqueIds)
    .all<{ id: number }>();

  const stmt = db.prepare('INSERT OR IGNORE INTO contact_label_links (contact_id, label_id) VALUES (?, ?)');
  for (const r of results) {
    await stmt.bind(contactId, r.id).run();
  }
}

export async function createContact(
  db: D1Database,
  workspaceId: number,
  createdBy: number,
  data: { type: ContactType; name: string; company: string; phone: string; email: string; ownerId: number; labelIds: number[] },
): Promise<ContactDto> {
  const now = new Date().toISOString();
  const searchText = buildSearchText(data);
  const res = await db
    .prepare(
      `INSERT INTO contacts (workspace_id, type, name, company, phone, email, search_text, owner_id, created_by, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(workspaceId, data.type, data.name, data.company, data.phone, data.email, searchText, data.ownerId, createdBy, now, now)
    .run();

  const contactId = Number(res.meta.last_row_id);
  if (data.labelIds.length > 0) {
    await replaceContactLabels(db, workspaceId, contactId, data.labelIds);
  }
  const created = await getContactById(db, workspaceId, contactId);
  if (!created) throw new Error('Không thể đọc khách hàng vừa tạo.');
  return created;
}

export async function updateContact(
  db: D1Database,
  workspaceId: number,
  contactId: number,
  current: ContactDto,
  patch: { type?: ContactType; name?: string; company?: string; phone?: string; email?: string; ownerId?: number; labelIds?: number[] },
): Promise<ContactDto> {
  const next = {
    type: patch.type ?? current.type,
    name: patch.name ?? current.name,
    company: patch.company ?? current.company,
    phone: patch.phone ?? current.phone,
    email: patch.email ?? current.email,
    ownerId: patch.ownerId ?? current.ownerId,
  };
  const now = new Date().toISOString();
  await db
    .prepare(
      `UPDATE contacts
       SET type = ?, name = ?, company = ?, phone = ?, email = ?, search_text = ?, owner_id = ?, updated_at = ?
       WHERE workspace_id = ? AND id = ?`,
    )
    .bind(next.type, next.name, next.company, next.phone, next.email, buildSearchText(next), next.ownerId, now, workspaceId, contactId)
    .run();

  if (patch.labelIds !== undefined) {
    await replaceContactLabels(db, workspaceId, contactId, patch.labelIds);
  }
  const updated = await getContactById(db, workspaceId, contactId);
  if (!updated) throw new Error('Không thể đọc khách hàng vừa cập nhật.');
  return updated;
}

export async function hasOpenDeals(db: D1Database, workspaceId: number, contactId: number): Promise<boolean> {
  const hasDealsTable = await db
    .prepare("SELECT 1 AS ok FROM sqlite_master WHERE type = 'table' AND name = 'deals'")
    .first<{ ok: number }>();
  if (!hasDealsTable) return false;
  const row = await db
    .prepare(
      `SELECT 1 AS ok
       FROM deals d
       JOIN deal_stages s ON s.id = d.stage_id
       WHERE d.workspace_id = ? AND d.contact_id = ? AND s.kind = 'open'
       LIMIT 1`,
    )
    .bind(workspaceId, contactId)
    .first<{ ok: number }>();
  return Boolean(row);
}

export async function deleteContact(db: D1Database, workspaceId: number, contactId: number): Promise<void> {
  await db.prepare('DELETE FROM contacts WHERE workspace_id = ? AND id = ?').bind(workspaceId, contactId).run();
}

export async function listLabels(db: D1Database, workspaceId: number): Promise<LabelDto[]> {
  const { results } = await db
    .prepare('SELECT id, name, color FROM contact_labels WHERE workspace_id = ? ORDER BY id ASC')
    .bind(workspaceId)
    .all<LabelDto>();
  return results;
}

export async function countLabels(db: D1Database, workspaceId: number): Promise<number> {
  const row = await db
    .prepare('SELECT COUNT(*) AS total FROM contact_labels WHERE workspace_id = ?')
    .bind(workspaceId)
    .first<{ total: number }>();
  return row?.total ?? 0;
}

export async function findLabelByNormalizedName(
  db: D1Database,
  workspaceId: number,
  normalizedName: string,
  excludeId?: number,
): Promise<LabelDto | null> {
  const query = excludeId
    ? 'SELECT id, name, color FROM contact_labels WHERE workspace_id = ? AND normalized_name = ? AND id != ?'
    : 'SELECT id, name, color FROM contact_labels WHERE workspace_id = ? AND normalized_name = ?';
  const stmt = excludeId ? db.prepare(query).bind(workspaceId, normalizedName, excludeId) : db.prepare(query).bind(workspaceId, normalizedName);
  return (await stmt.first<LabelDto>()) ?? null;
}

export async function getLabelById(db: D1Database, workspaceId: number, labelId: number): Promise<LabelDto | null> {
  return (
    (await db
      .prepare('SELECT id, name, color FROM contact_labels WHERE workspace_id = ? AND id = ?')
      .bind(workspaceId, labelId)
      .first<LabelDto>()) ?? null
  );
}

export async function createLabel(db: D1Database, workspaceId: number, name: string, color: string): Promise<LabelDto> {
  const now = new Date().toISOString();
  const res = await db
    .prepare('INSERT INTO contact_labels (workspace_id, name, normalized_name, color, created_at) VALUES (?, ?, ?, ?, ?)')
    .bind(workspaceId, name, normalizeVietnamese(name), color, now)
    .run();
  return { id: Number(res.meta.last_row_id), name, color };
}

export async function updateLabel(
  db: D1Database,
  workspaceId: number,
  labelId: number,
  name: string,
  color: string,
): Promise<LabelDto> {
  await db
    .prepare('UPDATE contact_labels SET name = ?, normalized_name = ?, color = ? WHERE workspace_id = ? AND id = ?')
    .bind(name, normalizeVietnamese(name), color, workspaceId, labelId)
    .run();
  return { id: labelId, name, color };
}

export async function deleteLabel(db: D1Database, workspaceId: number, labelId: number): Promise<void> {
  await db.prepare('DELETE FROM contact_labels WHERE workspace_id = ? AND id = ?').bind(workspaceId, labelId).run();
}

export async function listContactNotes(db: D1Database, workspaceId: number, contactId: number): Promise<ContactNoteDto[]> {
  const { results } = await db
    .prepare(
      `SELECT n.id, n.contact_id, n.type, n.content, n.noted_at, n.author_id,
         u.display_name AS author_name, u.avatar_file_id AS author_avatar_file_id,
         n.created_at, n.updated_at
       FROM contact_notes n
       JOIN users u ON u.id = n.author_id
       WHERE n.workspace_id = ? AND n.contact_id = ?
       ORDER BY n.noted_at DESC, n.id DESC`,
    )
    .bind(workspaceId, contactId)
    .all<NoteRow>();
  return results.map(toNoteDto);
}

export async function getContactNoteById(
  db: D1Database,
  workspaceId: number,
  contactId: number,
  noteId: number,
): Promise<ContactNoteDto | null> {
  const row = await db
    .prepare(
      `SELECT n.id, n.contact_id, n.type, n.content, n.noted_at, n.author_id,
         u.display_name AS author_name, u.avatar_file_id AS author_avatar_file_id,
         n.created_at, n.updated_at
       FROM contact_notes n
       JOIN users u ON u.id = n.author_id
       WHERE n.workspace_id = ? AND n.contact_id = ? AND n.id = ?`,
    )
    .bind(workspaceId, contactId, noteId)
    .first<NoteRow>();
  return row ? toNoteDto(row) : null;
}

export async function createContactNote(
  db: D1Database,
  workspaceId: number,
  contactId: number,
  authorId: number,
  data: { type: NoteType; content: string; notedAt: string },
): Promise<ContactNoteDto> {
  const now = new Date().toISOString();
  const res = await db
    .prepare(
      `INSERT INTO contact_notes (workspace_id, contact_id, type, content, noted_at, author_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(workspaceId, contactId, data.type, data.content, data.notedAt, authorId, now, now)
    .run();
  const note = await getContactNoteById(db, workspaceId, contactId, Number(res.meta.last_row_id));
  if (!note) throw new Error('Không thể đọc ghi chú vừa tạo.');
  return note;
}

export async function updateContactNote(
  db: D1Database,
  workspaceId: number,
  contactId: number,
  noteId: number,
  patch: { type: NoteType; content: string; notedAt: string },
): Promise<ContactNoteDto> {
  const now = new Date().toISOString();
  await db
    .prepare('UPDATE contact_notes SET type = ?, content = ?, noted_at = ?, updated_at = ? WHERE workspace_id = ? AND contact_id = ? AND id = ?')
    .bind(patch.type, patch.content, patch.notedAt, now, workspaceId, contactId, noteId)
    .run();
  const note = await getContactNoteById(db, workspaceId, contactId, noteId);
  if (!note) throw new Error('Không thể đọc ghi chú vừa cập nhật.');
  return note;
}

export async function deleteContactNote(db: D1Database, workspaceId: number, contactId: number, noteId: number): Promise<void> {
  await db
    .prepare('DELETE FROM contact_notes WHERE workspace_id = ? AND contact_id = ? AND id = ?')
    .bind(workspaceId, contactId, noteId)
    .run();
}
