import type { Task } from '../../../core/api/types';

export type TaskCreateSheetProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultWorkspaceId?: number;
  onCreated?: (task: Task) => void;
};

export type TaskDetailSheetProps = {
  taskId: number | null;
  workspaceId: number | null;
  onClose: () => void;
  onChanged?: () => void;
};
