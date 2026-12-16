import { onWorkspaceDeleted, registerWorkspaceMembershipChecker } from '../../core/hooks';
import { listWorkspaceFiles, removeFiles } from '../../modules/file-upload/index';
import { findMembership } from '../../modules/team-workspace/index';

export function registerTeamWorkspaceFileUpload(): void {
  registerWorkspaceMembershipChecker(findMembership);
  onWorkspaceDeleted(async (db, bucket, workspaceId) => {
    const files = await listWorkspaceFiles(db, workspaceId);
    await removeFiles(db, bucket, files);
  });
}

