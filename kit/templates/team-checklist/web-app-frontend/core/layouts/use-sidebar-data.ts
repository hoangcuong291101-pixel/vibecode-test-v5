import { useCallback, useEffect, useState } from 'react';
import { getUnreadCount } from '../api/inbox';
import { getMyOpenTaskCount } from '../api/tasks';
import { listWorkspaces } from '../api/workspaces';
import type { Workspace } from '../api/types';
import { useDataChanged } from '../lib/refresh';
import { useRoute } from '../router';

export type SidebarData = {
  managedTeams: Workspace[];
  // Teams the person belongs to in any role ("Tạo việc" shows when this is above 0).
  teamCount: number;
  // Tasks assigned to me that are not done yet.
  openTaskCount: number;
  unreadCount: number;
};

const EMPTY: SidebarData = { managedTeams: [], teamCount: 0, openTaskCount: 0, unreadCount: 0 };
const POLL_MS = 30_000;

// Numbers and teams shown in the side bar. Reloads on mount, when the route changes, after any
// emitDataChanged(), and polls the unread count every 30 s. A failed call keeps the previous value.
export function useSidebarData(): SidebarData {
  const [data, setData] = useState<SidebarData>(EMPTY);
  const { path } = useRoute();

  const loadAll = useCallback(() => {
    void Promise.allSettled([
      listWorkspaces(),
      getMyOpenTaskCount(),
      getUnreadCount(),
    ]).then(([teams, tasks, unread]) => {
      setData((previous) => ({
        managedTeams: teams.status === 'fulfilled' ? teams.value.filter((team) => team.role !== 'member') : previous.managedTeams,
        teamCount: teams.status === 'fulfilled' ? teams.value.length : previous.teamCount,
        openTaskCount: tasks.status === 'fulfilled' ? tasks.value : previous.openTaskCount,
        unreadCount: unread.status === 'fulfilled' ? unread.value : previous.unreadCount,
      }));
    });
  }, []);

  useEffect(loadAll, [loadAll, path]);
  useDataChanged(loadAll);

  useEffect(() => {
    const timer = window.setInterval(() => {
      getUnreadCount().then(
        (unreadCount) => setData((previous) => ({ ...previous, unreadCount })),
        () => undefined,
      );
    }, POLL_MS);
    return () => window.clearInterval(timer);
  }, []);

  return data;
}
