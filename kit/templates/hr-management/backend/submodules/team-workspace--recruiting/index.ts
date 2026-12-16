import { onWorkspaceMemberRemoved } from '../../core/hooks';

export { hrInviteRoutes, hrMemberRoleRoutes, hrWorkspaceInviteRoutes } from './invite-codes.route';

export function registerTeamWorkspaceRecruiting(): void {
  onWorkspaceMemberRemoved(async (db, workspaceId, userId) => {
    await db
      .prepare('DELETE FROM job_members WHERE user_id = ? AND job_id IN (SELECT id FROM jobs WHERE workspace_id = ?)')
      .bind(userId, workspaceId)
      .run();
    await db
      .prepare('UPDATE tasks SET assignee_id = NULL WHERE workspace_id = ? AND assignee_id = ?')
      .bind(workspaceId, userId)
      .run();
  });
}
