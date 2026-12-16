export type FileOwnerType = 'candidate' | 'employee';

export type FileRecord = {
  id: number;
  r2Key: string;
  ownerType: FileOwnerType;
  ownerId: number | null;
  workspaceId: number | null;
  title: string | null;
  uploadedBy: number | null;
  contentType: string;
  sizeBytes: number;
  originalName: string;
  createdAt: string;
};

export type FileInfo = {
  id: number;
  url: string;
  title: string | null;
  contentType: string;
  sizeBytes: number;
  originalName: string;
  uploadedBy: number | null;
  uploadedByName?: string | null;
  createdAt: string;
};

type Row = {
  id: number;
  r2_key: string;
  owner_type: FileOwnerType;
  owner_id: number | null;
  workspace_id: number | null;
  title: string | null;
  uploaded_by: number | null;
  uploaded_by_name?: string | null;
  content_type: string;
  size_bytes: number;
  original_name: string;
  created_at: string;
};

const toRecord = (row: Row): FileRecord => ({
  id: row.id,
  r2Key: row.r2_key,
  ownerType: row.owner_type,
  ownerId: row.owner_id,
  workspaceId: row.workspace_id,
  title: row.title,
  uploadedBy: row.uploaded_by,
  contentType: row.content_type,
  sizeBytes: row.size_bytes,
  originalName: row.original_name,
  createdAt: row.created_at,
});

export const toInfo = (
  file: Pick<FileRecord, 'id' | 'title' | 'contentType' | 'sizeBytes' | 'originalName' | 'uploadedBy' | 'createdAt'>,
  uploadedByName?: string | null,
): FileInfo => ({
  id: file.id,
  url: `/api/documents/${file.id}`,
  title: file.title,
  contentType: file.contentType,
  sizeBytes: file.sizeBytes,
  originalName: file.originalName,
  uploadedBy: file.uploadedBy,
  ...(uploadedByName !== undefined ? { uploadedByName } : {}),
  createdAt: file.createdAt,
});

export async function insertFile(db: D1Database, input: Omit<FileRecord, 'id'>): Promise<FileRecord> {
  const result = await db
    .prepare(
      `INSERT INTO documents (r2_key, owner_type, owner_id, workspace_id, title, uploaded_by, content_type, size_bytes, original_name, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      input.r2Key,
      input.ownerType,
      input.ownerId,
      input.workspaceId,
      input.title,
      input.uploadedBy,
      input.contentType,
      input.sizeBytes,
      input.originalName,
      input.createdAt,
    )
    .run();
  return { ...input, id: result.meta.last_row_id };
}

export async function findFile(db: D1Database, id: number): Promise<FileRecord | null> {
  const row = await db.prepare('SELECT * FROM documents WHERE id = ?').bind(id).first<Row>();
  return row ? toRecord(row) : null;
}

export async function deleteFileRow(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM documents WHERE id = ?').bind(id).run();
}

export async function deleteFileRows(db: D1Database, ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  const marks = ids.map(() => '?').join(', ');
  await db.prepare(`DELETE FROM documents WHERE id IN (${marks})`).bind(...ids).run(); // sql-safe: marks contains only '?' placeholders matching ids.length
}

export async function listAvatarFilesOf(db: D1Database, userId: number): Promise<FileRecord[]> {
  const { results } = await db
    .prepare("SELECT * FROM documents WHERE owner_type = 'avatar' AND uploaded_by = ?")
    .bind(userId)
    .all<Row>();
  return results.map(toRecord);
}

export async function listByOwner(
  db: D1Database,
  workspaceId: number,
  ownerType: 'candidate' | 'employee',
  ownerId: number,
): Promise<FileInfo[]> {
  const { results } = await db
    .prepare(
      `SELECT f.*, u.display_name AS uploaded_by_name
       FROM documents f
       LEFT JOIN users u ON u.id = f.uploaded_by
       WHERE f.workspace_id = ? AND f.owner_type = ? AND f.owner_id = ?
       ORDER BY f.created_at DESC, f.id DESC`,
    )
    .bind(workspaceId, ownerType, ownerId)
    .all<Row>();
  return results.map((r) => toInfo(toRecord(r), r.uploaded_by_name ?? null));
}

export async function listFilesOfWorkspace(db: D1Database, workspaceId: number): Promise<FileRecord[]> {
  const { results } = await db.prepare('SELECT * FROM documents WHERE workspace_id = ?').bind(workspaceId).all<Row>();
  return results.map(toRecord);
}
