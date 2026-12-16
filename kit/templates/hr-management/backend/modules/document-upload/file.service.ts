import type { ObjectStorage } from '../../core/lib/storage';
import { cleanName, deleteObjects } from '../../core/lib/storage';
import { BusinessError } from '../../core/errors';
import * as filesRepository from './file.repo';
import type { FileInfo, FileRecord } from './file.repo';
import { findMembership } from '../team-workspace/index';
import type { Access } from '../team-workspace/index';
import { hrCan as can } from '../../core/helpers/hr-roles';
import { detectFileType, isAllowedCandidateCv, isAllowedEmployeeDoc } from './file-types';

export { listByOwner } from './file.repo';

const NOT_FOUND = 'Không tìm thấy tệp này.';
const MAX_DOC_BYTES = 5 * 1024 * 1024;
const FORM_OVERHEAD = 64 * 1024;

type Ctx = { db: D1Database; bucket: ObjectStorage; userId: number };
type CandidateAuthorizer = (access: Access, candidateId: number) => Promise<void>;

let candidateAuthorizer: CandidateAuthorizer | null = null;

export function registerCandidateDocumentAuthorizer(fn: CandidateAuthorizer): void {
  candidateAuthorizer = fn;
}

export async function removeFiles(db: D1Database, bucket: ObjectStorage, files: FileRecord[]): Promise<void> {
  if (files.length === 0) return;
  await filesRepository.deleteFileRows(db, files.map((file) => file.id));
  await deleteObjects(bucket, files.map((file) => file.r2Key));
}

export async function readDocumentUpload(
  request: Request,
  parseBody: () => Promise<Record<string, string | File | (string | File)[]>>,
  kind: 'candidate' | 'employee',
): Promise<{ bytes: Uint8Array; contentType: string; originalName: string; fields: Record<string, string> }> {
  const declared = Number(request.headers.get('content-length') ?? '0');
  if (declared > MAX_DOC_BYTES + FORM_OVERHEAD) {
    throw new BusinessError(413, kind === 'candidate' ? 'Tệp CV tối đa 5 MB.' : 'Tệp tài liệu tối đa 5 MB.');
  }
  if (!(request.headers.get('content-type') ?? '').toLowerCase().startsWith('multipart/form-data')) {
    throw new BusinessError(400, 'Vui lòng chọn tệp tải lên.');
  }
  const form = await parseBody().catch(() => null);
  const file = form?.file;
  if (!form || !(file instanceof File)) {
    throw new BusinessError(400, 'Vui lòng chọn tệp tải lên.');
  }
  if (file.size === 0) throw new BusinessError(400, 'Tệp tải lên đang rỗng.');
  if (file.size > MAX_DOC_BYTES) {
    throw new BusinessError(413, kind === 'candidate' ? 'Tệp CV tối đa 5 MB.' : 'Tệp tài liệu tối đa 5 MB.');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const originalName = cleanName(file.name);
  const detected = detectFileType(bytes, originalName);
  if (kind === 'candidate' && !isAllowedCandidateCv(detected)) {
    throw new BusinessError(400, 'Chỉ nhận tệp PDF, DOC hoặc DOCX.');
  }
  if (kind === 'employee' && !isAllowedEmployeeDoc(detected)) {
    throw new BusinessError(400, 'Chỉ nhận tệp PDF, DOC, DOCX, JPG hoặc PNG.');
  }
  const fields: Record<string, string> = {};
  for (const [k, v] of Object.entries(form)) {
    if (typeof v === 'string') fields[k] = v;
  }
  return { bytes, contentType: detected!.contentType, originalName, fields };
}

export async function storeDocument(
  db: D1Database,
  bucket: ObjectStorage,
  input: {
    workspaceId: number;
    ownerType: 'candidate' | 'employee';
    ownerId: number;
    title: string | null;
    uploadedBy: number | null;
    bytes: Uint8Array;
    contentType: string;
    originalName: string;
  },
): Promise<FileInfo> {
  const key = `ws/${input.workspaceId}/${input.ownerType}/${input.ownerId}/${crypto.randomUUID()}`;
  await bucket.put(key, input.bytes, { contentType: input.contentType });
  try {
    const record = await filesRepository.insertFile(db, {
      r2Key: key,
      ownerType: input.ownerType,
      ownerId: input.ownerId,
      workspaceId: input.workspaceId,
      title: input.title ?? input.originalName,
      uploadedBy: input.uploadedBy,
      contentType: input.contentType,
      sizeBytes: input.bytes.length,
      originalName: input.originalName,
      createdAt: new Date().toISOString(),
    });
    return filesRepository.toInfo(record);
  } catch (error) {
    await deleteObjects(bucket, [key]);
    throw error;
  }
}

export async function copyFileToEmployee(
  db: D1Database,
  bucket: ObjectStorage,
  sourceFileId: number,
  workspaceId: number,
  employeeId: number,
  uploadedBy: number,
): Promise<FileInfo | null> {
  const src = await filesRepository.findFile(db, sourceFileId);
  if (!src || src.workspaceId !== workspaceId) return null;
  const obj = await bucket.get(src.r2Key);
  if (!obj) return null;
  const bytes = new Uint8Array(await new Response(obj.body).arrayBuffer());
  return storeDocument(db, bucket, {
    workspaceId,
    ownerType: 'employee',
    ownerId: employeeId,
    title: `CV - ${src.originalName}`,
    uploadedBy,
    bytes,
    contentType: src.contentType,
    originalName: src.originalName,
  });
}

export async function getFile(ctx: Ctx, fileId: number): Promise<{ body: ReadableStream; contentType: string; size: number; originalName: string }> {
  const file = await filesRepository.findFile(ctx.db, fileId);
  if (!file || !file.workspaceId) throw new BusinessError(404, NOT_FOUND);

  const role = await findMembership(ctx.db, file.workspaceId, ctx.userId);
  if (!role) throw new BusinessError(404, NOT_FOUND);

  if (file.ownerType === 'candidate' && file.ownerId !== null && candidateAuthorizer) {
    const access: Access = { db: ctx.db, files: ctx.bucket, userId: ctx.userId, workspaceId: file.workspaceId, role };
    await candidateAuthorizer(access, file.ownerId);
  } else if (file.ownerType === 'employee') {
    if (!can(role, 'employee.view_basic')) throw new BusinessError(404, NOT_FOUND);
  }

  const obj = await ctx.bucket.get(file.r2Key);
  if (!obj) throw new BusinessError(404, NOT_FOUND);
  return { body: obj.body, contentType: file.contentType, size: file.sizeBytes, originalName: file.originalName };
}

export async function deleteFile(ctx: Ctx, fileId: number): Promise<void> {
  const file = await filesRepository.findFile(ctx.db, fileId);
  if (!file || !file.workspaceId) throw new BusinessError(404, NOT_FOUND);

  const role = await findMembership(ctx.db, file.workspaceId, ctx.userId);
  if (!role) throw new BusinessError(404, NOT_FOUND);
  if (file.ownerType === 'candidate' && !can(role, 'candidate.manage')) {
    throw new BusinessError(403, 'Chỉ Tuyển dụng hoặc Quản trị được xoá tệp ứng viên.');
  }
  if (file.ownerType === 'employee' && !can(role, 'employee.manage')) {
    throw new BusinessError(403, 'Chỉ Quản trị được xoá tài liệu nhân sự.');
  }
  if (file.ownerType === 'candidate' && file.ownerId !== null) {
    await ctx.db
      .prepare('UPDATE candidates SET primary_file_id = NULL WHERE id = ? AND primary_file_id = ?')
      .bind(file.ownerId, file.id)
      .run();
  }

  await filesRepository.deleteFileRow(ctx.db, file.id);
  await deleteObjects(ctx.bucket, [file.r2Key]);
}

export async function listWorkspaceDocuments(db: D1Database, workspaceId: number): Promise<FileRecord[]> {
  return filesRepository.listFilesOfWorkspace(db, workspaceId);
}
