import { describe, expect, it } from 'vitest';
import { registerTeamWorkspaceNotifications } from '../index';

describe('team-workspace--notifications', () => {
  it('R1: registers notification recorder without throwing', () => {
    expect(() => registerTeamWorkspaceNotifications()).not.toThrow();
  });
});

