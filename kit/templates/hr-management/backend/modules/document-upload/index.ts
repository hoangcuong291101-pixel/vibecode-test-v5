export { documentRoutes, workspaceDocumentRoutes } from './file.route';
export {
  copyFileToEmployee,
  listByOwner,
  listWorkspaceDocuments,
  readDocumentUpload,
  registerCandidateDocumentAuthorizer,
  removeFiles,
  storeDocument,
} from './file.service';
export type { FileInfo, FileOwnerType, FileRecord } from './file.repo';
export * from './file-types';
