import type { TaskDetailSheetProps } from './sheet-types';
import { TaskSheet } from './TaskSheet';

// Opens when ?task=&ws= are in the URL (App.tsx passes them): the shared task sheet in edit mode.
export function TaskDetailSheet({ taskId, workspaceId, onClose, onChanged }: TaskDetailSheetProps) {
  return <TaskSheet open={taskId !== null && workspaceId !== null} taskId={taskId} workspaceId={workspaceId} onClose={onClose} onChanged={onChanged} />;
}
