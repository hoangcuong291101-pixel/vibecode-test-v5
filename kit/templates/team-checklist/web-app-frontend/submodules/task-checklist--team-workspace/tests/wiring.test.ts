import { describe, expect, it } from 'vitest';
import { getTeamSettingsSections, getTeamTabs } from '../../../core/hooks';
import { registerTaskChecklistTeamWorkspaceFrontend } from '../index';

describe('task-checklist--team-workspace (frontend)', () => {
  it('U1: registers tasks tab and status/label settings sections', () => {
    registerTaskChecklistTeamWorkspaceFrontend();
    expect(getTeamTabs().some((t) => t.id === 'tasks')).toBe(true);
    expect(getTeamSettingsSections().some((s) => s.id === 'statuses')).toBe(true);
    expect(getTeamSettingsSections().some((s) => s.id === 'labels')).toBe(true);
  });
});
