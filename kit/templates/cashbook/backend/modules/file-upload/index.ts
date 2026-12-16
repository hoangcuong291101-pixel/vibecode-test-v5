export { fileRoutes } from './file-upload.route';
export {
  assertCommentFiles,
  attachCommentFiles,
  claimAvatar,
  filesOfComments,
  listCommentFilesOf,
  listFilesByOwnerIds,
  listWorkspaceFiles,
  removeFiles,
  removeOtherAvatars,
} from './file.service';
export type { FileInfo, FileRecord } from './file.repo';
export * from './file-upload.schema';
