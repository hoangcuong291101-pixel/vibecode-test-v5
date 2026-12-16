import {
  onWorkspaceMemberRemoved,
  registerMemberStatsEnricher,
  registerWorkspaceStatsEnricher,
} from '../../core/hooks';
import {
  getMemberStatsInWorkspace,
  getWorkspaceStatsForUser,
  unassignUserInWorkspace,
} from '../../modules/task-checklist/index';

export function registerTaskChecklistTeamWorkspace(): void {
  onWorkspaceMemberRemoved(unassignUserInWorkspace);
  registerWorkspaceStatsEnricher(getWorkspaceStatsForUser);
  registerMemberStatsEnricher(getMemberStatsInWorkspace);
}

