// LAYER 4 · repositories: the files table (one row per image; the bytes are in R2).
export type FileRecord = {
  id: number;
  r2Key: string;
  ownerType: 'avatar' | 'comment';
  ownerId: number | null;
  workspaceId: number | null;
  uploadedBy: number;
  contentType: string;
  sizeBytes: number;
  originalName: string;
  createdAt: string;
};

// What the API shows about a file.
export type FileInfo = { id: number; url: string; contentType: string; sizeBytes: number; originalName: string; createdAt: string };

type Row = {
  id: number; r2_key: string; owner_type: 'avatar' | 'comment'; owner_id: number | null; workspace_id: number | null;
  uploaded_by: number; content_type: string; size_bytes: number; original_name: string; created_at: string;
};

const toRecord = (row: Row): FileRecord => ({
  id: row.id, r2Key: row.r2_key, ownerType: row.owner_type, ownerId: row.owner_id, workspaceId: row.workspace_id,
  uploadedBy: row.uploaded_by, contentType: row.content_type, sizeBytes: row.size_bytes, originalName: row.original_name, createdAt: row.created_at,
});

export const toInfo = (file: Pick<FileRecord, 'id' | 'contentType' | 'sizeBytes' | 'originalName' | 'createdAt'>): FileInfo => ({
  id: file.id, url: `/api/files/${file.id}`, contentType: file.contentType, sizeBytes: file.sizeBytes, originalName: file.originalName, createdAt: file.createdAt,
});

export async function insertFile(db: D1Database, input: Omit<FileRecord, 'id' | 'ownerId'>): Promise<FileRecord> {
  const result = await db
    .prepare(
      `INSERT INTO files (r2_key, owner_type, owner_id, workspace_id, uploaded_by, content_type, size_bytes, original_name, created_at)
       VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(input.r2Key, input.ownerType, input.workspaceId, input.uploadedBy, input.contentType, input.sizeBytes, input.originalName, input.createdAt)
    .run();
  return { ...input, id: result.meta.last_row_id, ownerId: null };
}

export async function findFile(db: D1Database, id: number): Promise<FileRecord | null> {
  const row = await db.prepare('SELECT * FROM files WHERE id = ?').bind(id).first<Row>();
  return row ? toRecord(row) : null;
}

export async function deleteFileRow(db: D1Database, id: number): Promise<void> {
  await db.prepare('DELETE FROM files WHERE id = ?').bind(id).run();
}

// Every avatar file this user uploaded (the current one and any not yet used).
export async function listAvatarFilesOf(db: D1Database, userId: number): Promise<FileRecord[]> {
  const { results } = await db.prepare("SELECT * FROM files WHERE owner_type = 'avatar' AND uploaded_by = ?").bind(userId).all<Row>();
  return results.map(toRecord);
}

export async function attachToOwner(db: D1Database, ids: number[], ownerId: number): Promise<void> {
  for (const id of ids) await db.prepare('UPDATE files SET owner_id = ? WHERE id = ?').bind(ownerId, id).run();
}

export async function listCommentFiles(db: D1Database, commentIds: number[]): Promise<FileRecord[]> {
  if (commentIds.length === 0) return [];
  const marks = commentIds.map(() => '?').join(', ');
  const { results } = await db.prepare(`SELECT * FROM files WHERE owner_type = 'comment' AND owner_id IN (${marks}) ORDER BY id`).bind(...commentIds).all<Row>(); // sql-safe: placeholder list
  return results.map(toRecord);
}

export async function listFilesByOwnerIds(db: D1Database, ownerType: 'avatar' | 'comment', ownerIds: number[]): Promise<FileRecord[]> {
  if (ownerIds.length === 0) return [];
  const marks = ownerIds.map(() => '?').join(', ');
  const { results } = await db
    .prepare(`SELECT * FROM files WHERE owner_type = ? AND owner_id IN (${marks}) ORDER BY id`) // sql-safe: placeholder list
    .bind(ownerType, ...ownerIds)
    .all<Row>();
  return results.map(toRecord);
}

export async function listFilesOfWorkspace(db: D1Database, workspaceId: number): Promise<FileRecord[]> {
  const { results } = await db.prepare('SELECT * FROM files WHERE workspace_id = ?').bind(workspaceId).all<Row>();
  return results.map(toRecord);
}

export async function listStaleUnattached(db: D1Database, olderThan: string): Promise<FileRecord[]> {
  const { results } = await db
    .prepare("SELECT * FROM files WHERE owner_type = 'comment' AND owner_id IS NULL AND created_at < ? LIMIT 100")
    .bind(olderThan)
    .all<Row>();
  return results.map(toRecord);
}

export async function deleteFileRows(db: D1Database, ids: number[]): Promise<void> {
  for (const id of ids) await deleteFileRow(db, id);
}
