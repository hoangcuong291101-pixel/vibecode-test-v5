import { useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { createStatusSchema } from 'backend/contract';
import { createStatus, deleteStatus, listStatuses, updateStatus } from '../../core/api/tasks';
import type { LabelColor, Workspace, WorkspaceStatus } from '../../core/api/types';
import ColorPicker from '../../core/components/ColorPicker';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import ErrorText from '../../core/components/ErrorText';
import LabelChip from '../../core/components/LabelChip';
import RightSheet from '../../core/components/RightSheet';
import StatusSelect from '../../core/components/StatusSelect';
import TextField from '../../core/components/TextField';
import { Button } from '../../core/components/ui/button';
import { fieldErrors, focusField } from '../../core/helpers/form-errors';
import { emitDataChanged } from '../../core/lib/refresh';
import { useLoader } from '../../core/hooks/use-loader';
import { can } from '../../modules/team-workspace/index';
import { errorMessage } from '../../modules/team-workspace/index';

export default function StatusSettings({ workspace }: { workspace: Workspace }) {
  const { id } = workspace;
  const allowed = can(workspace.role, 'status.manage');
  const result = useLoader(() => listStatuses(id), `settings-statuses-${id}`);
  const statuses = result.data ?? [];
  const [editor, setEditor] = useState<{ id?: number; name: string; color: LabelColor }>();
  const [removing, setRemoving] = useState<WorkspaceStatus>();
  const [nameError, setNameError] = useState<string>();
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  async function run(call: () => Promise<unknown>, success: string, onDone?: () => void) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(undefined);
    try {
      await call();
      onDone?.();
      toast.success(success);
      emitDataChanged();
    } catch (caught) {
      const message = errorMessage(caught);
      if (editor && message === 'Đã có trạng thái tên này.') {
        setNameError(message);
        focusField('name', { name: 'status-name' });
      } else setError(message);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function edit(status?: WorkspaceStatus) {
    setError(undefined);
    setNameError(undefined);
    setEditor({ id: status?.id, name: status?.name ?? '', color: status?.color ?? 'gray' });
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editor) return;
    const checked = fieldErrors(createStatusSchema, editor);
    if (!checked.success) {
      setNameError(checked.errors.name);
      focusField(checked.firstField, { name: 'status-name' }, event.currentTarget);
      return;
    }
    const statusId = editor.id;
    void run(() => statusId === undefined ? createStatus(id, checked.data) : updateStatus(id, statusId, checked.data),
      statusId === undefined ? 'Đã thêm trạng thái.' : 'Đã lưu trạng thái.', () => setEditor(undefined));
  }

  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-card border border-border bg-surface p-5">
      <h2 className="text-lg font-semibold">Trạng thái</h2>
      {result.error && <div className="flex flex-wrap items-center gap-2">
        <ErrorText testId="team-status-load-error">Không tải được trạng thái.</ErrorText>
        <Button data-test="team-status-retry" size="sm" variant="outline" onClick={result.retry}>Thử lại</Button>
      </div>}
      {result.loading && <p data-test="team-status-loading" role="status" className="text-muted-foreground">Đang tải…</p>}
      {statuses.length > 0 && <>
        <div className="grid gap-2">
          <label htmlFor="team-status-default" className="text-sm font-medium">Trạng thái mặc định khi tạo việc</label>
          <StatusSelect id="team-status-default" testId="team-status-default" width="full" label="Trạng thái mặc định khi tạo việc"
            options={statuses} value={statuses.find(status => status.isDefault)} disabled={!allowed || busy}
            onValueChange={status => void run(() => updateStatus(id, status.id, { isDefault: true }), 'Đã đổi trạng thái mặc định.')} />
        </div>
        <ul className="divide-y divide-border" data-test="team-status-list">
          {statuses.map(status => (
            <li key={status.id} data-test="team-status-row" data-id={status.id} className="flex flex-wrap items-center gap-2 py-2">
              <LabelChip name={status.name} color={status.color} />
              <span className="grow text-sm text-muted-foreground">{status.usage} việc</span>
              {allowed && <>
                <Button data-test="team-status-edit" variant="outline" size="sm" onClick={() => edit(status)}>Sửa</Button>
                <Button data-test="team-status-delete" variant="outline" size="sm" onClick={() => {
                  setError(undefined);
                  if (status.isDefault) setError('Hãy chọn trạng thái mặc định khác trước khi xoá.');
                  else if (status.usage) setError('Trạng thái này đang được dùng.');
                  else setRemoving(status);
                }}>Xoá</Button>
              </>}
            </li>
          ))}
        </ul>
      </>}
      {!editor && !removing && error && <ErrorText testId="team-status-error">{error}</ErrorText>}
      {allowed && <div><Button data-test="team-status-add" variant="outline" onClick={() => edit()}><Plus />Thêm trạng thái</Button></div>}
      <RightSheet testId="status-sheet" title={editor?.id ? 'Sửa trạng thái' : 'Thêm trạng thái'} open={Boolean(editor)}
        onOpenChange={open => { if (!open && !busy) setEditor(undefined); }}
        footer={<>
          <Button data-test="status-cancel" variant="outline" disabled={busy} onClick={() => setEditor(undefined)}>Huỷ</Button>
          <Button data-test="status-submit" type="submit" form="status-form" busy={busy}>{editor?.id ? 'Lưu thay đổi' : 'Thêm trạng thái'}</Button>
        </>}>
        {editor && <form data-test="status-form" id="status-form" noValidate onSubmit={save} className="grid gap-4">
          <TextField testId="status-name" label="Tên trạng thái" placeholder="Ví dụ: Đang làm" value={editor.name} error={nameError}
            onChange={event => { setNameError(undefined); setEditor({ ...editor, name: event.target.value }); }} />
          <div className="grid gap-2">
            <p className="text-sm font-medium">Màu trạng thái</p>
            <ColorPicker testId="status-color" label="Màu trạng thái" value={editor.color} onChange={color => setEditor({ ...editor, color })} />
          </div>
          {error && <ErrorText testId="status-form-error">{error}</ErrorText>}
        </form>}
      </RightSheet>
      <ConfirmDialog open={Boolean(removing)} testPrefix="status-delete" title={`Xoá trạng thái ${removing?.name ?? ''}?`}
        message="Trạng thái sẽ được gỡ khỏi nhóm." confirmLabel="Xoá trạng thái" busy={busy} error={error}
        onCancel={() => setRemoving(undefined)} onConfirm={() => {
          if (removing) void run(() => deleteStatus(id, removing.id), 'Đã xoá trạng thái.', () => setRemoving(undefined));
        }} />
    </section>
  );
}
