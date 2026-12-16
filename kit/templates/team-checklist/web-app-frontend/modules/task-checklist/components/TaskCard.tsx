// Adapted from greatstack-pm (MIT): src/components/ProjectTasks.jsx (task row) and MyTasksSidebar.jsx (meta line)
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Calendar, MessageSquare, Pencil, Trash2 } from 'lucide-react';
import { deleteTask, listStatuses, updateTask } from '../../../core/api/tasks';
import type { StatusSummary, Task } from '../../../core/api/types';
import Avatar from '../../../core/components/Avatar';
import ConfirmDialog from '../../../core/components/ConfirmDialog';
import ItemCard from '../../../core/components/ItemCard';
import LabelChip from '../../../core/components/LabelChip';
import StatusSelect from '../../../core/components/StatusSelect';
import TeamSwatch from '../../../core/components/TeamSwatch';
import { Button } from '../../../core/components/ui/button';
import { cn } from '../../../core/lib/utils';
import { emitDataChanged } from '../../../core/lib/refresh';
import { openTask, useRoute } from '../../../core/router';
import { dueInfo } from './date-utils';

type TaskCardProps = {
  task: Task;
  // Team color square + team name after the title (Việc của tôi, Tìm kiếm).
  showTeam?: boolean;
  // Assignee avatar at the end of the facts line (team list).
  showAssignee?: boolean;
  // Today as "yyyy-mm-dd" when the server already told us (keeps "Hôm nay" in step with the groups).
  today?: string;
  statuses?: StatusSummary[];
  kanban?: boolean;
};

// One task card: title + team, description, facts. Right side: status (saves at once), edit, delete. Clicking the body opens the task sheet.
export default function TaskCard({ task, showTeam = false, showAssignee = false, today, statuses, kanban = false }: TaskCardProps) {
  const { query } = useRoute();
  const [status, setStatus] = useState(task.taskStatus);
  const [loadedStatuses, setLoadedStatuses] = useState<StatusSummary[]>([]);
  const [saving, setSaving] = useState(false);
  const [asking, setAsking] = useState(false);
  const [deleting, setDeleting] = useState(false);
  useEffect(() => setStatus(task.taskStatus), [task.taskStatus]);

  const done = status.isComplete;
  const meta: React.ReactNode[] = [];
  if (task.dueDate) {
    const due = dueInfo(task.dueDate, done, today);
    meta.push(
      <span data-test="task-due" key="due" className={cn('inline-flex items-center gap-1', due.tone === 'overdue' && 'text-destructive', due.tone === 'today' && 'text-highlight')}>
        <Calendar className="size-3" aria-hidden="true" />
        {due.text}
      </span>,
    );
  }
  if (task.subtaskCount.total > 0) {
    meta.push(
      <span data-test="task-subtasks-count" key="subtasks" title="Việc con đã xong" className="tabular-nums">
        {task.subtaskCount.done}/{task.subtaskCount.total}
      </span>,
    );
  }
  if (task.labels.length > 0) {
    meta.push(
      <span data-test="task-labels" key="labels" className="inline-flex items-center gap-1">
        {task.labels.slice(0, 2).map((label) => (
          <LabelChip key={label.id} name={label.name} color={label.color} />
        ))}
        {task.labels.length > 2 && <span>+{task.labels.length - 2}</span>}
      </span>,
    );
  }
  if (task.commentCount > 0) {
    meta.push(
      <span data-test="task-comments-count" key="comments" title="Bình luận" className="inline-flex items-center gap-1 tabular-nums">
        <MessageSquare className="size-3" aria-hidden="true" />
        {task.commentCount}
      </span>,
    );
  }
  if (showAssignee) meta.push(<Avatar key="assignee" user={task.assignee} size="sm" />);

  async function changeStatus(next: StatusSummary) {
    if (saving || next.id === status.id) return;
    const before = status;
    setStatus(next);
    setSaving(true);
    try {
      await updateTask(task.workspaceId, task.id, { statusId: next.id });
      toast.success('Đã đổi trạng thái.');
      emitDataChanged();
    } catch (error) {
      setStatus(before);
      toast.error(error instanceof Error ? error.message : 'Không đổi được trạng thái.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    setDeleting(true);
    try {
      await deleteTask(task.workspaceId, task.id);
      toast.success('Đã xoá việc.');
      setAsking(false);
      emitDataChanged();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Không xoá được việc.');
    } finally {
      setDeleting(false);
    }
  }

  const open = () => openTask(task.id, task.workspaceId);

  return (
    <>
      <ItemCard
        testPrefix="task"
        compact={kanban}
        openTestId={kanban ? 'my-tasks-kanban-open' : undefined}
        itemId={task.id}
        title={task.title}
        aside={
          showTeam ? (
            <span data-test="task-team" className="inline-flex items-center gap-2 text-xs leading-4 font-medium text-muted-foreground">
              <TeamSwatch color={task.workspace.color} />
              {task.workspace.name}
            </span>
          ) : undefined
        }
        description={task.description.trim()}
        meta={meta}
        muted={done}
        selected={String(task.id) === query.get('task')}
        onOpen={open}
        actions={
          <>
            <StatusSelect testId="task-status" value={status} options={statuses ?? (loadedStatuses.length ? loadedStatuses : [status])}
              onOpenChange={open => { if (open && !statuses) void listStatuses(task.workspaceId).then(setLoadedStatuses).catch(error => toast.error(error.message)); }}
              openOnClick={kanban} width={kanban ? 'full' : 'row'} onValueChange={changeStatus} label={`Trạng thái: ${task.title}`} disabled={saving} />
            {!kanban && <>
            <Button data-test="task-edit" variant="ghost" size="icon" aria-label="Sửa việc" title="Sửa việc" onClick={open}>
              <Pencil />
            </Button>
            <Button data-test="task-delete" variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label="Xoá việc" title="Xoá việc" onClick={() => setAsking(true)}>
              <Trash2 />
            </Button>
            </>}
          </>
        }
      />
      <ConfirmDialog
        open={asking}
        title="Xoá việc này?"
        message="Việc con và bình luận cũng bị xoá. Không khôi phục được."
        confirmLabel="Xoá việc"
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
