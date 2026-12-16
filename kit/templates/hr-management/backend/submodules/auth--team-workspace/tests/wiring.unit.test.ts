import { describe, expect, it } from 'vitest';
import { getSignupInviteClaimer, getSignupInviteResolver } from '../../../core/hooks';
import { registerAuthTeamWorkspace } from '../index';

describe('auth--team-workspace', () => {
  it('R1: registers signup invite hooks', () => {
    registerAuthTeamWorkspace();
    expect(getSignupInviteResolver()).toBeTypeOf('function');
    expect(getSignupInviteClaimer()).toBeTypeOf('function');
  });
});

