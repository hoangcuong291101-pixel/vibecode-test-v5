// Adapted from greatstack-pm (MIT): src/pages/TaskDetails.jsx (subtask list)
import { useRef, useState } from 'react';
import { toast } from 'sonner';
import { Plus, Trash2 } from 'lucide-react';
import { addSubtaskSchemaForCount, updateSubtaskSchema } from 'backend/contract';
import ErrorText from '../../../core/components/ErrorText';
import { Button } from '../../../core/components/ui/button';
import { Checkbox } from '../../../core/components/ui/checkbox';
import { Input } from '../../../core/components/ui/input';
import { fieldErrors } from '../../../core/helpers/form-errors';
import { cn } from '../../../core/lib/utils';

export type ChecklistItem = { id: number; title: string; done: boolean };

type SubtaskChecklistProps = {
  items: ChecklistItem[];
  // Each callback may be async (saving to the server) and may throw: the error shows as a toast.
  onAdd: (title: string) => void | Promise<void>;
  onToggle: (item: ChecklistItem, done: boolean) => void | Promise<void>;
  onRename: (item: ChecklistItem, title: string) => void | Promise<void>;
  onRemove: (item: ChecklistItem) => void | Promise<void>;
  // A server or task-form error about the checklist as a whole (shown under the add field).
  error?: string;
  // Create sheet: schema errors of single rows, by row id.
  rowErrors?: Record<number, string>;
};

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

// A plain checklist: tick box + name; click a name to rename; trash button to remove; an input at the bottom adds.
export default function SubtaskChecklist({ items, onAdd, onToggle, onRename, onRemove, error, rowErrors }: SubtaskChecklistProps) {
  const [addText, setAddText] = useState('');
  const [addError, setAddError] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [editError, setEditError] = useState('');
  const [adding, setAdding] = useState(false);
  const addInput = useRef<HTMLInputElement>(null);
  const done = items.filter((item) => item.done).length;

  async function guard(action: () => void | Promise<void>, fallback: string) {
    try {
      await action();
    } catch (error) {
      toast.error(errorText(error, fallback));
    }
  }

  async function add() {
    if (adding) return;
    const parsed = fieldErrors(addSubtaskSchemaForCount(items.length), { title: addText });
    if (!parsed.success) {
      setAddError(parsed.errors.title ?? parsed.errors.form ?? '');
      addInput.current?.focus();
      return;
    }
    setAdding(true);
    try {
      await onAdd(parsed.data.title);
      setAddText('');
      setAddError('');
    } catch (caught) {
      setAddError(errorText(caught, 'Không thêm được việc con.'));
      addInput.current?.focus();
    } finally {
      setAdding(false);
    }
  }

  // Enter or leaving the field saves; an invalid name keeps the field open with its error.
  function finishRename(item: ChecklistItem) {
    const parsed = fieldErrors(updateSubtaskSchema, { title: editText });
    if (!parsed.success) return setEditError(parsed.errors.title ?? parsed.errors.form ?? '');
    setEditingId(null);
    setEditError('');
    if (parsed.data.title === item.title) return;
    void guard(() => onRename(item, parsed.data.title ?? item.title), 'Không đổi được tên việc con.');
  }

  return (
    <section data-test="subtasks" aria-label="Việc con" className="mt-6">
      <h3 className="mb-2 flex items-baseline gap-2 text-lg leading-6 font-semibold">
        Việc con
        {items.length > 0 && (
          <span data-test="subtasks-count" className="text-sm font-normal text-muted-foreground tabular-nums">
            {done}/{items.length}
          </span>
        )}
      </h3>
      <ul>
        {items.map((item) => (
          <li data-test="subtasks-row" data-id={item.id} key={item.id} className="flex flex-wrap items-center gap-x-3 border-b border-border py-2">
            <Checkbox data-test="subtasks-toggle" checked={item.done} aria-label={`Xong: ${item.title}`} onCheckedChange={(checked) => void guard(() => onToggle(item, checked === true), 'Không lưu được việc con.')} />
            {editingId === item.id ? (
              <Input
                data-test="subtasks-edit-input"
                data-escape-cancels=""
                value={editText}
                aria-label="Tên việc con"
                placeholder="Nhập tên việc con"
                aria-invalid={editError ? true : undefined}
                className="h-8 min-w-0 flex-1"
                onChange={(event) => {
                  setEditText(event.target.value);
                  setEditError('');
                }}
                onBlur={() => finishRename(item)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') {
                    event.preventDefault();
                    finishRename(item);
                  } else if (event.key === 'Escape') {
                    event.stopPropagation();
                    setEditingId(null);
                    setEditError('');
                  }
                }}
              />
            ) : (
              <button
                type="button"
                data-test="subtasks-edit"
                title="Bấm để đổi tên"
                onClick={() => {
                  setEditingId(item.id);
                  setEditText(item.title);
                  setEditError('');
                }}
                className={cn('min-w-0 flex-1 rounded-ui text-left text-sm leading-5 wrap-anywhere outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50', item.done && 'text-muted-foreground line-through')}
              >
                {item.title}
              </button>
            )}
            <Button data-test="subtasks-delete" variant="ghost" size="icon" className="text-destructive hover:bg-destructive/10 hover:text-destructive" aria-label={`Xoá việc con: ${item.title}`} onClick={() => void guard(() => onRemove(item), 'Không xoá được việc con.')}>
              <Trash2 />
            </Button>
            {(editingId === item.id ? editError : rowErrors?.[item.id]) && (
              <div className="basis-full pl-7">
                <ErrorText testId="subtasks-row-error" variant="field">{editingId === item.id ? editError : rowErrors?.[item.id]}</ErrorText>
              </div>
            )}
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <Input
            data-test="subtasks-input"
            ref={addInput}
            value={addText}
            placeholder="Thêm việc con, bấm Enter"
            aria-label="Tên việc con mới"
            autoComplete="off"
            aria-invalid={addError ? true : undefined}
            onChange={(event) => {
              setAddText(event.target.value);
              setAddError('');
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void add();
              }
            }}
          />
          {(addError || error) && <ErrorText testId="subtasks-error" variant="field">{addError || error}</ErrorText>}
        </div>
        <Button data-test="subtasks-add" variant="outline" size="icon" aria-label="Thêm việc con" disabled={adding} onClick={() => void add()}>
          <Plus />
        </Button>
      </div>
    </section>
  );
}
