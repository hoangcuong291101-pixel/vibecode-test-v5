import type { TaskCreateSheetProps } from './sheet-types';
import { TaskSheet } from './TaskSheet';

// "Tạo việc": the shared task sheet in create mode.
export function TaskCreateSheet({ open, onOpenChange, defaultWorkspaceId, onCreated }: TaskCreateSheetProps) {
  return <TaskSheet open={open} taskId={null} workspaceId={null} defaultWorkspaceId={defaultWorkspaceId} onClose={() => onOpenChange(false)} onCreated={onCreated} />;
}
