import { registerFileReadAuthorizer } from '../../core/hooks';
import { canReadCommentFile } from '../../modules/task-checklist/index';

export function registerFileUploadTaskChecklist(): void {
  registerFileReadAuthorizer('comment', async (ctx, file) => {
    if (file.workspaceId === null || file.ownerId === null) return false;
    return canReadCommentFile(ctx.db, ctx.bucket, ctx.userId, file.workspaceId, file.ownerId);
  });
}

