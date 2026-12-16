// Adapted from greatstack-pm (MIT): src/components/CreateTaskDialog.jsx (field set)
import type { ReactNode } from 'react';
import ErrorText from '../../../core/components/ErrorText';
import LabelToggle from '../../../core/components/LabelToggle';
import OptionSelect from '../../../core/components/OptionSelect';
import type { Option } from '../../../core/components/OptionSelect';
import StatusSelect from '../../../core/components/StatusSelect';
import TextField from '../../../core/components/TextField';
import { Button } from '../../../core/components/ui/button';
import { Input } from '../../../core/components/ui/input';
import { Label } from '../../../core/components/ui/label';
import type { FormErrors } from '../../../core/helpers/form-errors';
import { cn } from '../../../core/lib/utils';
import { addDays, todayDate } from './date-utils';
import type { TaskDraft } from './task-draft';
import type { TaskOptions } from './use-task-options';

// A label beside its control (label column 7rem, control fills the rest).
export function FieldSlot({ label, htmlFor, className, children }: { label: string; htmlFor?: string; className?: string; children: ReactNode }) {
  return (
    <div className={cn('grid grid-cols-[7rem_minmax(0,1fr)] items-start gap-3 py-2 max-sm:grid-cols-1 max-sm:gap-1', className)}>
      <Label htmlFor={htmlFor} className="pt-3 text-xs leading-4 font-medium text-muted-foreground max-sm:pt-0">
        {label}
      </Label>
      <div className="min-w-0">{children}</div>
    </div>
  );
}

const QUICK_DATES = [
  { key: 'today', label: 'Hôm nay' },
  { key: 'tomorrow', label: 'Ngày mai' },
  { key: 'nextweek', label: 'Tuần sau' },
  { key: 'clear', label: 'Xoá hạn' },
] as const;

function quickDate(key: (typeof QUICK_DATES)[number]['key']): string {
  const today = todayDate();
  if (key === 'today') return today;
  if (key === 'tomorrow') return addDays(today, 1);
  if (key === 'nextweek') return addDays(today, 7);
  return '';
}

type TaskFormProps = {
  draft: TaskDraft;
  onChange: (patch: Partial<TaskDraft>) => void;
  // Members and labels of the chosen team; null while they load.
  options: TaskOptions | null;
  // Used to build element ids so labels point at their controls.
  idPrefix: string;
  // First error of each field, keyed by the task schema path (title, dueDate, labelIds...).
  errors: FormErrors;
  // Edit only: the status select. Left out when creating (uses the team's default status).
  showStatus: boolean;
  // The "Nhóm" row: a select when creating, plain text when editing.
  team: ReactNode;
};

// The one task form, used by the create and the edit sheet: title, description, then the properties.
function FieldError({ testId, message }: { testId: string; message?: string }) {
  return message ? <ErrorText id={testId} testId={testId} variant="field">{message}</ErrorText> : null;
}

export default function TaskForm({ draft, onChange, options, idPrefix, errors, showStatus, team }: TaskFormProps) {
  const members: Option<string>[] = [
    { value: 'none', label: 'Chưa giao' },
    ...(options?.members ?? []).map((member) => ({ value: String(member.userId), label: member.isMe ? `${member.displayName} (Tôi)` : member.displayName })),
  ];
  const availableLabelIds = options ? draft.labelIds.filter((id) => options.labels.some((label) => label.id === id)) : draft.labelIds;
  const id = (name: string) => `${idPrefix}-${name}`;

  return (
    <div className="flex flex-col gap-4">
      <TextField
        testId="task-form-title"
        label="Tiêu đề"
        value={draft.title}
        placeholder="Ví dụ: Gửi báo giá cho khách"
        autoComplete="off"
        error={errors.title}
        onChange={(event) => onChange({ title: event.target.value })}
      />
      <TextField testId="task-form-description" label="Mô tả" placeholder="Thêm chi tiết về công việc" multiline rows={4} value={draft.description} error={errors.description} onChange={(event) => onChange({ description: event.target.value })} />
      <div className="flex flex-col">
        {team}
        {showStatus && (
          <FieldSlot label="Trạng thái" htmlFor={id('status')}>
            <StatusSelect testId="task-form-status" id={id('status')} errorId={errors.statusId ? 'task-form-status-error' : undefined} value={options?.statuses.find(status => status.id === draft.statusId)} options={options?.statuses ?? []} onValueChange={status => onChange({ statusId: status.id })} label="Trạng thái" width="full" />
            <FieldError testId="task-form-status-error" message={errors.statusId} />
          </FieldSlot>
        )}
        <FieldSlot label="Người làm" htmlFor={id('assignee')}>
          <OptionSelect testId="task-form-assignee" value={draft.assigneeId} options={members} onValueChange={(value) => onChange({ assigneeId: value })} label="Người làm" id={id('assignee')} errorId={errors.assigneeId ? 'task-form-assignee-error' : undefined} triggerClassName="w-full" />
          <FieldError testId="task-form-assignee-error" message={errors.assigneeId} />
        </FieldSlot>
        <FieldSlot label="Hạn chót" htmlFor={id('due')}>
          <Input data-test="task-form-due-date" id={id('due')} type="date" aria-invalid={errors.dueDate ? true : undefined} aria-describedby={errors.dueDate ? 'task-form-due-date-error' : undefined} value={draft.dueDate} onChange={(event) => onChange({ dueDate: event.target.value })} />
          <FieldError testId="task-form-due-date-error" message={errors.dueDate} />
          <div className="mt-2 flex flex-wrap gap-2">
            {QUICK_DATES.map((item) => (
              <Button data-test={`task-form-due-${item.key}`} key={item.key} variant="outline" size="sm" onClick={() => onChange({ dueDate: quickDate(item.key) })}>
                {item.label}
              </Button>
            ))}
          </div>
        </FieldSlot>
        <FieldSlot label="Nhãn">
          {options ? (
            <LabelToggle testId="task-form-label" errorId={errors.labelIds ? 'task-form-label-error' : undefined} labels={options.labels} value={draft.labelIds} onChange={(labelIds) => onChange({ labelIds })} emptyText="Nhóm chưa có nhãn." />
          ) : (
            <p data-test="task-form-label-loading" className="py-2 text-sm text-muted-foreground">Đang tải…</p>
          )}
          <FieldError testId="task-form-label-error" message={errors.labelIds} />
          {availableLabelIds.length !== draft.labelIds.length && (
            <Button data-test="task-form-remove-unavailable-labels" aria-describedby={errors.labelIds ? 'task-form-label-error' : undefined} variant="outline" size="sm" className="mt-2" onClick={() => onChange({ labelIds: availableLabelIds })}>
              Bỏ nhãn không còn trong nhóm
            </Button>
          )}
        </FieldSlot>
      </div>
    </div>
  );
}
