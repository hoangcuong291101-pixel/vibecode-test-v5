import { registerCandidateDocumentAuthorizer } from '../../modules/document-upload/index';
import { assertCandidateVisible } from '../../modules/recruiting/index';

export function registerDocumentUploadRecruiting(): void {
  registerCandidateDocumentAuthorizer(assertCandidateVisible);
}
