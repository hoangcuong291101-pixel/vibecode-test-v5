import { onWorkspaceDeleted } from '../../core/hooks';
import { listWorkspaceDocuments, removeFiles } from '../../modules/document-upload/index';

export function registerTeamWorkspaceDocumentUpload(): void {
  onWorkspaceDeleted(async (db, bucket, workspaceId) => {
    const docs = await listWorkspaceDocuments(db, workspaceId);
    await removeFiles(db, bucket, docs);
  });
}
