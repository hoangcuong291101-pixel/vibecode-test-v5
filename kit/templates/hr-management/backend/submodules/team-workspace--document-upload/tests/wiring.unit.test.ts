import { expect, it, vi } from 'vitest';
import { registerTeamWorkspaceDocumentUpload } from '../index';
import { emitWorkspaceDeleted } from '../../../core/hooks';
import { listWorkspaceDocuments, removeFiles } from '../../../modules/document-upload/index';
import type { ObjectStorage } from '../../../core/lib/storage';

vi.mock('../../../modules/document-upload/index', () => ({
  listWorkspaceDocuments: vi.fn().mockResolvedValue([{ id: 9 }]),
  removeFiles: vi.fn().mockResolvedValue(undefined),
}));

it('R1 removes documents belonging to the deleted workspace', async () => {
  const db = {} as D1Database;
  const bucket = {} as ObjectStorage;
  registerTeamWorkspaceDocumentUpload();
  await emitWorkspaceDeleted(db, bucket, 4);
  expect(listWorkspaceDocuments).toHaveBeenCalledWith(db, 4);
  expect(removeFiles).toHaveBeenCalledWith(db, bucket, [{ id: 9 }]);
});
