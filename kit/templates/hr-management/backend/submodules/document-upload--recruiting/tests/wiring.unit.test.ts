import { expect, it, vi } from 'vitest';
import { registerDocumentUploadRecruiting } from '../index';
import { registerCandidateDocumentAuthorizer } from '../../../modules/document-upload/index';
import { assertCandidateVisible } from '../../../modules/recruiting/index';

vi.mock('../../../modules/document-upload/index', () => ({ registerCandidateDocumentAuthorizer: vi.fn() }));
vi.mock('../../../modules/recruiting/index', () => ({ assertCandidateVisible: vi.fn() }));

it('R1 applies candidate visibility to document downloads', () => {
  registerDocumentUploadRecruiting();
  expect(registerCandidateDocumentAuthorizer).toHaveBeenCalledWith(assertCandidateVisible);
});
