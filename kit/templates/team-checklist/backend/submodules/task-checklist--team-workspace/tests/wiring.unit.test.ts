import { describe, expect, it } from 'vitest';
import { getMemberStatsEnricher, getWorkspaceStatsEnricher } from '../../../core/hooks';
import { registerTaskChecklistTeamWorkspace } from '../index';

describe('task-checklist--team-workspace', () => {
  it('R1: registers workspace and member stats enrichers', () => {
    registerTaskChecklistTeamWorkspace();
    expect(getWorkspaceStatsEnricher()).toBeTypeOf('function');
    expect(getMemberStatsEnricher()).toBeTypeOf('function');
  });
});

