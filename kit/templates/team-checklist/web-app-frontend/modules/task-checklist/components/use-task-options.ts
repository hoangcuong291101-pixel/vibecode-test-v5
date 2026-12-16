import { listLabels, listStatuses } from '../../../core/api/tasks';
import { listMembers } from '../../../core/api/workspaces';
import type { Label, Member, WorkspaceStatus } from '../../../core/api/types';
import { useLoader } from '../../../core/hooks/use-loader';

export type TaskOptions = { members: Member[]; labels: Label[]; statuses: WorkspaceStatus[] };

// Members and labels of one team (the choices in the task form). Pass null (or enabled=false) to load nothing.
export function useTaskOptions(workspaceId: number | null, enabled = true) {
  const active = enabled && workspaceId !== null;
  return useLoader<TaskOptions | null>(
    async () => {
      if (!active || workspaceId === null) return null;
      const [members, labels, statuses] = await Promise.all([listMembers(workspaceId), listLabels(workspaceId), listStatuses(workspaceId)]);
      return { members, labels, statuses };
    },
    active ? `options-${workspaceId}` : 'options-off',
  );
}
