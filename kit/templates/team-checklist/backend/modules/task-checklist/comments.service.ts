// LAYER 3 · services: comments. Reading and writing need to see the parent task (members: only tasks given to them).
import { BusinessError } from '../../core/errors';
import * as commentsRepository from './comments.repo';
import type { Comment } from './comments.repo';
import type { Access } from '../team-workspace/index';
import { can } from '../../core/helpers/workspace-roles';
import { parseId } from '../../core/helpers/validation';
import type { AddCommentInput, EditCommentInput } from './comments.schema';
import type { FileInfo } from '../file-upload/index';
import * as filesService from '../file-upload/index';
import { TASK_NOT_FOUND, loadVisibleTask, notifyTaskParticipants } from './task-access.service';

const MAX_COMMENTS = 500;
const NOT_FOUND = 'Không tìm thấy bình luận này.';

type FullComment = Comment & { canDelete: boolean; attachments: FileInfo[] };

const withDeletePermission = (access: Access, comment: Comment, attachments: FileInfo[]): FullComment => ({
  ...comment,
  canDelete: comment.isMine || can(access.role, 'comment.delete_any'),
  attachments,
});

export async function listComments(access: Access, rawTaskId: string): Promise<{ items: FullComment[] }> {
  const task = await loadVisibleTask(access, parseId(rawTaskId, TASK_NOT_FOUND));
  const items = await commentsRepository.listComments(access.db, task.id, access.userId);
  const files = await filesService.filesOfComments(access.db, items.map((comment) => comment.id));
  return { items: items.map((comment) => withDeletePermission(access, comment, files.get(comment.id) ?? [])) };
}

export async function addComment(access: Access, rawTaskId: string, parse: () => AddCommentInput) {
  const task = await loadVisibleTask(access, parseId(rawTaskId, TASK_NOT_FOUND));
  const { body, fileIds } = parse();
  await filesService.assertCommentFiles(access.db, access.userId, access.workspaceId, fileIds);
  if ((await commentsRepository.countComments(access.db, task.id)) >= MAX_COMMENTS) {
    throw new BusinessError(400, 'Việc này đã có tối đa 500 bình luận.');
  }
  const id = await commentsRepository.insertComment(access.db, {
    workspaceId: access.workspaceId,
    taskId: task.id,
    authorId: access.userId,
    body,
    now: new Date().toISOString(),
  });
  await filesService.attachCommentFiles(access.db, fileIds, id);
  await notifyTaskParticipants(access.db, task, access.userId, 'commented');
  return loadComment(access, id);
}

async function loadComment(access: Access, id: number) {
  const comment = await commentsRepository.findCommentById(access.db, id, access.userId);
  if (!comment) throw new BusinessError(404, NOT_FOUND);
  return withDeletePermission(access, comment, (await filesService.filesOfComments(access.db, [id])).get(id) ?? []);
}

// The comment's task must still be visible: otherwise the comment does not exist for the caller.
async function loadVisibleRecord(access: Access, rawId: string) {
  const record = await commentsRepository.findCommentRecord(access.db, access.workspaceId, parseId(rawId, NOT_FOUND));
  if (!record) throw new BusinessError(404, NOT_FOUND);
  await loadVisibleTask(access, record.taskId);
  return record;
}

export async function editComment(access: Access, rawId: string, parse: () => EditCommentInput) {
  const record = await loadVisibleRecord(access, rawId);
  if (record.authorId !== access.userId) throw new BusinessError(403, 'Bạn chỉ sửa được bình luận của mình.');
  const { body } = parse();
  await commentsRepository.updateCommentBody(access.db, record.id, body, new Date().toISOString());
  return loadComment(access, record.id);
}

export async function deleteComment(access: Access, rawId: string): Promise<void> {
  const record = await loadVisibleRecord(access, rawId);
  if (record.authorId !== access.userId && !can(access.role, 'comment.delete_any')) {
    throw new BusinessError(403, 'Bạn không có quyền xoá bình luận này.');
  }
  const files = await filesService.listCommentFilesOf(access.db, record.id);
  await commentsRepository.deleteComment(access.db, record.id);
  await filesService.removeFiles(access.db, access.files, files);
}
