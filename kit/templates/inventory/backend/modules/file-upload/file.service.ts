import { parseOptionalId } from '../../core/pure/common';
// LAYER 3 · services: images on R2 (avatars and comment pictures). Order rule: row first, R2 object after.
import type { ObjectStorage } from '../../core/lib/storage';
import { BusinessError } from '../../core/errors';
import { deleteObjects, putImage } from '../../core/lib/storage';
import { assertImageUploadSize, readImageUpload } from './upload';
import * as filesRepository from './file.repo';
import type { FileInfo, FileRecord } from './file.repo';
import { getFileReadAuthorizer, getWorkspaceMembershipChecker } from '../../core/hooks';
import { INVALID_DATA, parseInput } from '../../core/helpers/input';
import { uploadPurposeSchema } from './file-upload.schema';
import { parseId } from '../../core/helpers/validation';

const NOT_FOUND = 'Không tìm thấy ảnh này.';
const STALE_AFTER_MS = 24 * 60 * 60 * 1000;
const NO_WORKSPACE = 'Bạn không còn ở trong nhóm này.';

type Ctx = { db: D1Database; bucket: ObjectStorage; userId: number };

// Removes rows and then R2 objects of the given files.
export async function removeFiles(db: D1Database, bucket: ObjectStorage, files: FileRecord[]): Promise<void> {
  if (files.length === 0) return;
  await filesRepository.deleteFileRows(db, files.map((file) => file.id));
  await deleteObjects(bucket, files.map((file) => file.r2Key));
}

// Comment pictures uploaded but never attached for over 24 hours; runs opportunistically on upload.
async function cleanStale(ctx: Ctx): Promise<void> {
  const stale = await filesRepository.listStaleUnattached(ctx.db, new Date(Date.now() - STALE_AFTER_MS).toISOString());
  await removeFiles(ctx.db, ctx.bucket, stale);
}

export async function upload(
  ctx: Ctx,
  request: Request,
  parseBody: () => Promise<Record<string, string | File | (string | File)[]>>,
  workspaceHeader: string | undefined,
): Promise<FileInfo> {
  // The purpose decides the size limit, so a first cheap pass reads it after the file passes the largest limit.
  const upload = await readImageUpload(request, parseBody);
  const purpose = parseInput(uploadPurposeSchema, upload.fields.purpose);
  let workspaceId: number | null = null;
  if (purpose === 'avatar') {
    assertImageUploadSize(upload.bytes.length, purpose);
  } else {
    workspaceId = parseOptionalId(workspaceHeader) ?? null;
    if (workspaceId === null) throw new BusinessError(403, NO_WORKSPACE, 'no-workspace');
    const checkMember = getWorkspaceMembershipChecker();
    if (!checkMember || (await checkMember(ctx.db, workspaceId, ctx.userId)) === null) {
      throw new BusinessError(403, NO_WORKSPACE, 'no-workspace');
    }
    await cleanStale(ctx);
  }
  const key = await putImage(ctx.bucket, workspaceId === null ? `avatar/${ctx.userId}` : `ws/${workspaceId}/comment`, upload.bytes, upload.contentType);
  try {
    const record = await filesRepository.insertFile(ctx.db, {
      r2Key: key, ownerType: purpose, workspaceId, uploadedBy: ctx.userId, contentType: upload.contentType,
      sizeBytes: upload.bytes.length, originalName: upload.originalName, createdAt: new Date().toISOString(),
    });
    return filesRepository.toInfo(record);
  } catch (error) {
    await deleteObjects(ctx.bucket, [key]);
    throw error;
  }
}

// Who may read: an avatar, any signed-in person; otherwise an unattached upload by its uploader, or delegated to registered authorizer.
async function canRead({ db, bucket, userId }: Ctx, file: FileRecord): Promise<boolean> {
  if (file.ownerType === 'avatar') return true;
  if (file.ownerId === null) return file.uploadedBy === userId;
  const authorize = getFileReadAuthorizer(file.ownerType);
  return authorize ? authorize({ db, bucket, userId }, file) : false;
}

export async function getFile(ctx: Ctx, rawId: string): Promise<{ body: ReadableStream; contentType: string; size: number }> {
  const file = await filesRepository.findFile(ctx.db, parseId(rawId, NOT_FOUND));
  if (!file || !(await canRead(ctx, file))) throw new BusinessError(404, NOT_FOUND);
  const object = await ctx.bucket.get(file.r2Key);
  if (!object) throw new BusinessError(404, NOT_FOUND);
  return { body: object.body, contentType: file.contentType, size: file.sizeBytes };
}

// Only the uploader, only a picture not attached yet (taken out of the form before sending).
export async function deleteFile(ctx: Ctx, rawId: string): Promise<void> {
  const file = await filesRepository.findFile(ctx.db, parseId(rawId, NOT_FOUND));
  if (!file || file.uploadedBy !== ctx.userId) throw new BusinessError(404, NOT_FOUND);
  if (file.ownerId !== null) throw new BusinessError(400, 'Ảnh này đã được gắn, không gỡ được.');
  await removeFiles(ctx.db, ctx.bucket, [file]);
}

// Attaches uploaded comment pictures to a comment. Each must be the caller's, unattached, from this workspace.
export async function assertCommentFiles(db: D1Database, userId: number, workspaceId: number, ids: number[]): Promise<void> {
  for (const id of ids) {
    const file = await filesRepository.findFile(db, id);
    if (!file || file.ownerType !== 'comment' || file.uploadedBy !== userId || file.ownerId !== null || file.workspaceId !== workspaceId) throw new BusinessError(400, INVALID_DATA);
  }
}

export const attachCommentFiles = (db: D1Database, ids: number[], commentId: number) => filesRepository.attachToOwner(db, ids, commentId);

export async function filesOfComments(db: D1Database, commentIds: number[]): Promise<Map<number, FileInfo[]>> {
  const map = new Map<number, FileInfo[]>();
  for (const file of await filesRepository.listCommentFiles(db, commentIds)) {
    const list = map.get(file.ownerId ?? 0) ?? [];
    list.push(filesRepository.toInfo(file));
    map.set(file.ownerId ?? 0, list);
  }
  return map;
}

export const listCommentFilesOf = (db: D1Database, commentId: number) => filesRepository.listCommentFiles(db, [commentId]);

export const listFilesByOwnerIds = (db: D1Database, ownerType: 'avatar' | 'comment', ownerIds: number[]) =>
  filesRepository.listFilesByOwnerIds(db, ownerType, ownerIds);
export const listWorkspaceFiles = (db: D1Database, workspaceId: number) => filesRepository.listFilesOfWorkspace(db, workspaceId);

// Avatar: all of the user's avatar files except `keepId`.
export async function removeOtherAvatars(db: D1Database, bucket: ObjectStorage, userId: number, keepId: number | null): Promise<void> {
  const others = (await filesRepository.listAvatarFilesOf(db, userId)).filter((file) => file.id !== keepId);
  await removeFiles(db, bucket, others);
}

export async function claimAvatar(db: D1Database, userId: number, id: number): Promise<void> {
  const file = await filesRepository.findFile(db, id);
  if (!file || file.ownerType !== 'avatar' || file.uploadedBy !== userId) throw new BusinessError(400, 'Ảnh không hợp lệ.');
  await filesRepository.attachToOwner(db, [file.id], userId);
}
