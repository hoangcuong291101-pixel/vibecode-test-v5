import { registerNotificationEnricher } from '../../core/hooks';
import { listVisibleTaskTitles } from '../../modules/task-checklist/index';

export function registerTaskChecklistNotifications(): void {
  registerNotificationEnricher(async (db, userId, items) => {
    const taskIds = [...new Set(items.map((i) => i.taskId).filter((id): id is number => id !== null))];
    if (taskIds.length === 0) return items;
    const titles = await listVisibleTaskTitles(db, userId, taskIds);
    return items.map((item) => {
      if (item.taskId === null) return item;
      const title = titles.get(item.taskId);
      if (title === undefined) return { ...item, taskId: null, taskTitle: null };
      return { ...item, taskTitle: title };
    });
  });
}

