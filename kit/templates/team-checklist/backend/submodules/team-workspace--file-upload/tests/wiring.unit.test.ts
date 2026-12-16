import { describe, expect, it } from 'vitest';
import { getWorkspaceMembershipChecker } from '../../../core/hooks';
import { registerTeamWorkspaceFileUpload } from '../index';

describe('team-workspace--file-upload', () => {
  it('R1: registers workspace membership checker', () => {
    registerTeamWorkspaceFileUpload();
    expect(getWorkspaceMembershipChecker()).toBeTypeOf('function');
  });
});

