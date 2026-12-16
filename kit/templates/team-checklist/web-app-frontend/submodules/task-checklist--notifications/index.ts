import { registerNotificationHandler } from '../../core/hooks';
import { openTask } from '../../core/router';

export function registerTaskChecklistNotificationsFrontend(): void {
  registerNotificationHandler({
    describe: (item) => {
      const task = item.taskTitle ? `“${item.taskTitle}”` : 'một việc';
      switch (item.type) {
        case 'assigned':
          return `đã giao cho bạn việc ${task}.`;
        case 'commented':
          return `đã bình luận ở ${task}.`;
        case 'status_changed':
          return `đã đổi trạng thái của ${task}.`;
        default:
          return null;
      }
    },
    onOpen: (item) => {
      if (item.taskId !== null && item.workspace) {
        openTask(item.taskId, item.workspace.id);
        return true;
      }
      return false;
    },
  });
}

