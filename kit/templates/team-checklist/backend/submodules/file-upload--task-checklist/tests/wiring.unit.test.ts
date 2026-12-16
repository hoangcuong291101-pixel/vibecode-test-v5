import { describe, expect, it } from 'vitest';
import { getFileReadAuthorizer } from '../../../core/hooks';
import { registerFileUploadTaskChecklist } from '../index';

describe('file-upload--task-checklist', () => {
  it('R1: registers comment file read authorizer', () => {
    registerFileUploadTaskChecklist();
    expect(getFileReadAuthorizer('comment')).toBeTypeOf('function');
  });
});

