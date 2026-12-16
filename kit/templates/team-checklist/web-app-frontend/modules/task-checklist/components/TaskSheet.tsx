// Adapted from greatstack-pm (MIT): src/pages/TaskDetails.jsx and src/components/CreateTaskDialog.jsx (one sheet for both)
import { useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { createTaskSchema, INVALID_TASK_ASSIGNEE, INVALID_TASK_LABEL, updateTaskSchema } from 'backend/contract';
import { INVALID_STATUS, NO_DEFAULT_STATUS } from 'backend/contract';
import { TOO_MANY_SUBTASKS } from 'backend/contract';
import ErrorText from '../../../core/components/ErrorText';
import { ApiError } from '../../../core/api/client';
import { createSubtask, createTask, deleteSubtask, deleteTask, getTask, updateSubtask, updateTask } from '../../../core/api/tasks';
import { listWorkspaces } from '../../../core/api/workspaces';
import type { Subtask, Task, TaskDetail } from '../../../core/api/types';
import ConfirmDialog from '../../../core/components/ConfirmDialog';
import EmptyState from '../../../core/components/EmptyState';
import OptionSelect from '../../../core/components/OptionSelect';
import RightSheet from '../../../core/components/RightSheet';
import TeamSwatch from '../../../core/components/TeamSwatch';
import { Button } from '../../../core/components/ui/button';
import { Skeleton } from '../../../core/components/ui/skeleton';
import { fieldErrors, focusField, serverErrorField } from '../../../core/helpers/form-errors';
import type { FormErrors } from '../../../core/helpers/form-errors';
import { emitDataChanged } from '../../../core/lib/refresh';
import { useAuth } from '../../auth/index';
import CommentSection from './CommentSection';
import SubtaskChecklist from './SubtaskChecklist';
import type { ChecklistItem } from './SubtaskChecklist';
import { draftFromTask, draftToInput, draftToUpdate, EMPTY_DRAFT, sameDraft } from './task-draft';
import type { TaskDraft } from './task-draft';
import TaskForm, { FieldSlot } from './TaskForm';
import { useLoader } from '../../../core/hooks/use-loader';
import { useTaskOptions, type TaskOptions } from './use-task-options';
import type { UpdateTaskInput } from 'backend/contract';

const FORM_ID = 'task-sheet-form';
// Schema path → data-test of the control to focus. Subtask rows of a new task focus their own row.
const FIELD_IDS = {
  title: 'task-form-title',
  workspaceId: 'task-form-team',
  description: 'task-form-description',
  statusId: 'task-form-status',
  assigneeId: 'task-form-assignee',
  dueDate: 'task-form-due-date',
  labelIds: 'task-form-label',
  subtasks: 'subtasks-input',
};
const SERVER_FIELDS = {
  'Tiêu đề không được để trống.': 'title',
  'Tiêu đề tối đa 200 ký tự.': 'title',
  'Mô tả tối đa 5000 ký tự.': 'description',
  [INVALID_STATUS]: 'statusId',
  'Hạn chót không hợp lệ.': 'dueDate',
  [INVALID_TASK_ASSIGNEE]: 'assigneeId',
  [INVALID_TASK_LABEL]: 'labelIds',
  'Mỗi việc gắn tối đa 10 nhãn.': 'labelIds',
  'Tên việc con không được để trống.': 'subtasks',
  'Tên việc con tối đa 200 ký tự.': 'subtasks',
  [TOO_MANY_SUBTASKS]: 'subtasks',
};
// Draft keys share their names with the schema paths.
const DRAFT_FIELDS = ['title', 'description', 'statusId', 'assigneeId', 'dueDate', 'labelIds'] as const;

export type TaskSheetProps = {
  open: boolean;
  // null = create a new task; otherwise edit this task (workspaceId is then required).
  taskId: number | null;
  workspaceId: number | null;
  // Create: the team preselected in the "Nhóm" select.
  defaultWorkspaceId?: number;
  onClose: () => void;
  onChanged?: () => void;
  onCreated?: (task: Task) => void;
};

type PanelProps = Omit<TaskSheetProps, 'taskId' | 'workspaceId'> & { taskId: number | null; workspaceId: number | null };

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function invalidSelections(fields: UpdateTaskInput, options: TaskOptions): FormErrors {
  const errors: FormErrors = {};
  const { assigneeId, statusId, labelIds } = fields;
  if (statusId !== undefined && !options.statuses.some((item) => item.id === statusId)) errors.statusId = INVALID_STATUS;
  if (assigneeId != null && !options.members.some((item) => item.userId === assigneeId)) errors.assigneeId = INVALID_TASK_ASSIGNEE;
  if (labelIds?.some((id) => !options.labels.some((item) => item.id === id))) errors.labelIds = INVALID_TASK_LABEL;
  return errors;
}

function Placeholder() {
  return (
    <div data-test="task-form-loading" aria-busy="true" aria-label="Đang tải" className="flex flex-col gap-4 pt-2">
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-10 w-full" />
      <Skeleton className="h-10 w-full" />
    </div>
  );
}

function TaskPanel({ open, taskId, workspaceId, defaultWorkspaceId, onClose, onChanged, onCreated }: PanelProps) {
  const creating = taskId === null;
  const { user } = useAuth();
  const initialDraft: TaskDraft = { ...EMPTY_DRAFT, assigneeId: String(user.id) };

  // Edit: the loaded task. Create: the team list and the local checklist.
  const [task, setTask] = useState<TaskDetail | null>(null);
  const [loadError, setLoadError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [draft, setDraft] = useState<TaskDraft | null>(creating ? initialDraft : null);
  const [chosenTeam, setChosenTeam] = useState<number | null>(defaultWorkspaceId ?? null);
  const [localItems, setLocalItems] = useState<ChecklistItem[]>([]);
  const nextLocalId = useRef(1);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saving, setSaving] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  const teams = useLoader(async () => (creating ? listWorkspaces() : []), creating ? 'task-sheet-teams' : 'task-sheet-teams-off');
  const teamList = teams.data ?? [];
  const preferredTeam = teamList.find((item) => item.id === chosenTeam);
  const team = creating ? (preferredTeam ?? (chosenTeam === null ? teamList[0] : undefined)) : undefined;
  useEffect(() => {
    if (team && chosenTeam === null) setChosenTeam(team.id);
  }, [team, chosenTeam]);

  const optionsTeamId = creating ? (team?.id ?? null) : workspaceId;
  const options = useTaskOptions(optionsTeamId);
  // While another team's choices load, show none (old members and labels do not belong to the new team).
  const optionData = options.refreshing ? null : (options.data ?? null);

  useEffect(() => {
    if (creating || workspaceId === null || taskId === null) return;
    let alive = true;
    getTask(workspaceId, taskId).then(
      (loaded) => {
        if (!alive) return;
        setTask(loaded);
        setDraft(draftFromTask(loaded));
        setLoadError('');
      },
      (error: unknown) => {
        if (!alive) return;
        if (error instanceof ApiError && (error.status === 403 || error.status === 404)) {
          toast.error(error.message);
          closeRef.current();
        } else setLoadError(errorText(error, 'Không tải được việc này.'));
      },
    );
    return () => {
      alive = false;
    };
  }, [creating, workspaceId, taskId, attempt]);

  const dirty = creating
    ? draft !== null && (!sameDraft(draft, initialDraft) || localItems.length > 0)
    : task !== null && draft !== null && !sameDraft(draft, draftFromTask(task));

  function patch(next: Partial<TaskDraft>) {
    setDraft((prev) => (prev ? { ...prev, ...next } : prev));
    const changed = DRAFT_FIELDS.filter((key) => next[key] !== undefined);
    if (changed.length) setErrors((prev) => ({ ...prev, ...Object.fromEntries(changed.map((key) => [key, undefined])) }));
  }

  function changeTeam(id: number) {
    setChosenTeam(id);
    setErrors((previous) => ({ ...previous, workspaceId: undefined }));
    patch({ assigneeId: String(user.id), labelIds: [] });
  }

  function showErrors(next: FormErrors, firstField: string | undefined) {
    const nestedLabelError = Object.keys(next).find((key) => key.startsWith('labelIds.'));
    setErrors(nestedLabelError && !next.labelIds ? { ...next, labelIds: next[nestedLabelError] } : next);
    const row = /^subtasks\.(\d+)/.exec(firstField ?? '');
    const item = row ? localItems[Number(row[1])] : undefined;
    if (item) document.querySelector<HTMLElement>(`[data-test="subtasks-row"][data-id="${item.id}"] [data-test="subtasks-edit"]`)?.focus();
    else focusField(firstField, FIELD_IDS);
  }

  function showServerError(error: unknown, fallback: string) {
    const message = errorText(error, fallback);
    if (message === NO_DEFAULT_STATUS) return showErrors({ workspaceId: message }, 'workspaceId');
    const field = error instanceof ApiError && error.status === 400 ? serverErrorField(message, SERVER_FIELDS) : 'form';
    if (field === 'form') toast.error(message);
    else showErrors({ [field]: message }, field);
  }

  function validateSelections(fields: UpdateTaskInput, choices: TaskOptions) {
    const next = invalidSelections(fields, choices);
    const first = Object.keys(next)[0];
    if (first) showErrors(next, first);
    return first === undefined;
  }

  async function create() {
    if (!draft || saving) return;
    if (!team) return showErrors({ workspaceId: 'Chọn nhóm hợp lệ.' }, 'workspaceId');
    const { statusId: _statusId, ...fields } = draftToInput(draft);
    const parsed = fieldErrors(createTaskSchema, { ...fields, subtasks: localItems.map((item) => ({ title: item.title, done: item.done })) });
    if (!parsed.success) return showErrors(parsed.errors, parsed.firstField);
    if (!optionData || !validateSelections(parsed.data, optionData)) return;
    if (!optionData.statuses.some((status) => status.isDefault)) {
      return showErrors({ workspaceId: NO_DEFAULT_STATUS }, 'workspaceId');
    }
    setSaving(true);
    setErrors({});
    try {
      const created = await createTask(team.id, parsed.data);
      toast.success(`Đã tạo việc trong ${team.name}.`);
      onClose();
      emitDataChanged();
      onCreated?.(created);
    } catch (error) {
      showServerError(error, 'Không tạo được việc.');
    } finally {
      setSaving(false);
    }
  }

  async function save() {
    if (!task || !draft || workspaceId === null || !dirty || saving) return;
    const parsed = fieldErrors(updateTaskSchema, draftToUpdate(draft, task));
    if (!parsed.success) return showErrors(parsed.errors, parsed.firstField);
    if (!optionData || !validateSelections(parsed.data, optionData)) return;
    setSaving(true);
    setErrors({});
    try {
      await updateTask(workspaceId, task.id, parsed.data);
      toast.success('Đã lưu.');
      onChanged?.();
      onClose();
    } catch (error) {
      showServerError(error, 'Không lưu được.');
    } finally {
      setSaving(false);
    }
  }

  async function remove() {
    if (!task || workspaceId === null) return;
    setDeleting(true);
    try {
      await deleteTask(workspaceId, task.id);
      toast.success('Đã xoá việc.');
      onChanged?.();
      onClose();
    } catch (error) {
      toast.error(errorText(error, 'Không xoá được việc.'));
      setDeleting(false);
      setAskDelete(false);
    }
  }

  function setSubtasks(subtasks: Subtask[]) {
    setTask((prev) => (prev ? { ...prev, subtasks, subtaskCount: { done: subtasks.filter((item) => item.done).length, total: subtasks.length } } : prev));
    onChanged?.();
  }

  // Create: schema errors of the local checklist come back as "subtasks.<index>.title"; show them on that row.
  const rowErrors = Object.fromEntries(
    localItems.flatMap((item, index) => {
      const message = errors[`subtasks.${index}.title`] ?? errors[`subtasks.${index}`];
      return message ? [[item.id, message]] : [];
    }),
  );
  function clearRowError(item: ChecklistItem) {
    const index = localItems.findIndex((row) => row.id === item.id);
    setErrors((prev) => ({ ...prev, [`subtasks.${index}.title`]: undefined, [`subtasks.${index}`]: undefined }));
  }

  // Checklist while creating: a local list sent with the task. While editing: every action saves at once.
  const checklist = creating
    ? {
        items: localItems,
        onAdd: (title: string) => {
          setLocalItems((prev) => [...prev, { id: nextLocalId.current++, title, done: false }]);
          setErrors((prev) => ({ ...prev, subtasks: undefined }));
        },
        onToggle: (item: ChecklistItem, done: boolean) => setLocalItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, done } : row))),
        onRename: (item: ChecklistItem, title: string) => {
          setLocalItems((prev) => prev.map((row) => (row.id === item.id ? { ...row, title } : row)));
          clearRowError(item);
        },
        onRemove: (item: ChecklistItem) => {
          setLocalItems((prev) => prev.filter((row) => row.id !== item.id));
          setErrors({});
        },
      }
    : {
        items: (task?.subtasks ?? []).map(({ id, title, done }) => ({ id, title, done })),
        onAdd: async (title: string) => {
          if (!task || workspaceId === null) return;
          const created = await createSubtask(workspaceId, task.id, title);
          setSubtasks([...task.subtasks, created]);
        },
        onToggle: async (item: ChecklistItem, done: boolean) => {
          if (!task || workspaceId === null) return;
          const before = task.subtasks;
          setSubtasks(before.map((row) => (row.id === item.id ? { ...row, done } : row)));
          try {
            await updateSubtask(workspaceId, item.id, { done });
          } catch (error) {
            setSubtasks(before);
            throw error;
          }
        },
        onRename: async (item: ChecklistItem, title: string) => {
          if (!task || workspaceId === null) return;
          const updated = await updateSubtask(workspaceId, item.id, { title });
          setSubtasks(task.subtasks.map((row) => (row.id === item.id ? updated : row)));
        },
        onRemove: async (item: ChecklistItem) => {
          if (!task || workspaceId === null) return;
          await deleteSubtask(workspaceId, item.id);
          setSubtasks(task.subtasks.filter((row) => row.id !== item.id));
        },
      };

  const footer = creating ? (
    <>
      <Button data-test="task-form-cancel" variant="outline" onClick={onClose}>
        Huỷ
      </Button>
      <Button data-test="task-form-submit" type="submit" form={FORM_ID} disabled={!teamList.length || (team !== undefined && !optionData)} busy={saving} busyLabel="Đang tạo…">
        Tạo việc
      </Button>
    </>
  ) : task ? (
    <>
      <Button data-test="task-form-delete" variant="outline" onClick={() => setAskDelete(true)}>
        Xoá việc
      </Button>
      <Button data-test="task-form-submit" type="submit" form={FORM_ID} disabled={!dirty || !optionData} busy={saving} busyLabel="Đang lưu…">
        Lưu thay đổi
      </Button>
    </>
  ) : undefined;

  const teamRow = creating ? (
    <FieldSlot label="Nhóm" htmlFor="task-sheet-team">
      {!!teamList.length && (
        <OptionSelect
          testId="task-form-team"
          value={team ? String(team.id) : ''}
          placeholder="Chọn nhóm"
          errorId={errors.workspaceId ? 'task-form-team-error' : undefined}
          options={teamList.map((item) => ({ value: String(item.id), label: item.name, icon: <TeamSwatch color={item.color} /> }))}
          onValueChange={(value) => changeTeam(Number(value))}
          label="Nhóm"
          id="task-sheet-team"
          triggerClassName="w-full"
        />
      )}
      {errors.workspaceId && <ErrorText id="task-form-team-error" testId="task-form-team-error" variant="field">{errors.workspaceId}</ErrorText>}
    </FieldSlot>
  ) : task ? (
    <FieldSlot label="Nhóm">
      <span data-test="task-form-team-name" className="inline-flex h-10 items-center gap-2 text-sm">
        <TeamSwatch color={task.workspace.color} />
        {task.workspace.name}
      </span>
    </FieldSlot>
  ) : null;

  let body;
  if (creating ? teams.error : loadError) {
    body = (
      <EmptyState
        testId="task-form-error"
        title={creating ? 'Không tải được danh sách nhóm.' : 'Không tải được việc này.'}
        hint={creating ? teams.error : loadError}
        action={<Button data-test="task-form-retry" variant="outline" onClick={creating ? teams.retry : () => setAttempt((n) => n + 1)}>Thử lại</Button>}
      />
    );
  } else if (creating ? teams.loading : !task || !draft) {
    body = <Placeholder />;
  } else if (creating && teamList.length === 0) {
    body = <EmptyState testId="task-form-empty" title="Chưa có nhóm nào." hint="Tạo nhóm hoặc nhận lời mời vào nhóm trước nhé." />;
  } else if (options.error && !options.data) {
    body = <EmptyState testId="task-form-error" title="Không tải được người làm và nhãn." hint={options.error} action={<Button data-test="task-form-retry" variant="outline" onClick={options.retry}>Thử lại</Button>} />;
  } else if (draft) {
    body = (
      <>
        <form data-test="task-form" id={FORM_ID} noValidate onSubmit={(event) => { event.preventDefault(); void (creating ? create() : save()); }}>
          <TaskForm draft={draft} onChange={patch} options={optionData} idPrefix="task-sheet" errors={errors} showStatus={!creating} team={teamRow} />
        </form>
        <SubtaskChecklist {...checklist} error={errors.subtasks} rowErrors={creating ? rowErrors : undefined} />
        {!creating && task && workspaceId !== null && (
          <CommentSection
            workspaceId={workspaceId}
            taskId={task.id}
            onCountChange={(count) => {
              setTask({ ...task, commentCount: count });
              onChanged?.();
            }}
          />
        )}
      </>
    );
  }

  return (
    <RightSheet testId={creating ? "task-create-sheet" : "task-edit-sheet"} open={open} onOpenChange={(next) => !next && onClose()} title={creating ? 'Tạo việc' : 'Sửa việc'} dirty={dirty} footer={footer}>
      {body}
      <ConfirmDialog
        open={askDelete}
        title="Xoá việc này?"
        message="Việc con và bình luận cũng bị xoá. Không khôi phục được."
        confirmLabel="Xoá việc"
        busy={deleting}
        onConfirm={remove}
        onCancel={() => setAskDelete(false)}
      />
    </RightSheet>
  );
}

type Shown = { taskId: number | null; workspaceId: number | null; open: boolean; session: number };

// One sheet for creating and editing. Keyed by task (and by each opening) so every opening starts with fresh state.
// After `open` turns false the panel stays mounted until the slide-out animation has played.
export function TaskSheet(props: TaskSheetProps) {
  const { open, taskId, workspaceId } = props;
  const [shown, setShown] = useState<Shown | null>(null);
  if (open && (!shown || !shown.open || shown.taskId !== taskId || shown.workspaceId !== workspaceId)) {
    setShown({ taskId, workspaceId, open: true, session: (shown?.session ?? 0) + 1 });
  } else if (!open && shown?.open) {
    setShown({ ...shown, open: false });
  }
  if (!shown) return null;
  return <TaskPanel key={`${shown.session}-${shown.workspaceId}-${shown.taskId}`} {...props} open={shown.open} taskId={shown.taskId} workspaceId={shown.workspaceId} />;
}
