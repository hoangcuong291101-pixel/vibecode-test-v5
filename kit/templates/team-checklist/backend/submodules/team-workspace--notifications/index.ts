import { registerNotificationRecorder } from '../../core/hooks';
import { recordInsertedInvitation, recordNotifications, type NewNotification, type NotificationType } from '../../modules/notifications/index';

export function registerTeamWorkspaceNotifications(): void {
  registerNotificationRecorder(async (db, events) => {
    const mapped: NewNotification[] = events.map((e) => ({
      recipientId: e.recipientId,
      actorId: e.actorId,
      type: e.type as NotificationType,
      workspaceId: e.workspaceId,
      taskId: e.taskId,
      invitationId: e.invitationId,
    }));
    await recordNotifications(db, mapped);
  }, recordInsertedInvitation);
}

