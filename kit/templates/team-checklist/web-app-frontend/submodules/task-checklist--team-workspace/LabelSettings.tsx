import { useState } from 'react';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import { ApiError } from '../../core/api/client';
import { deleteLabel, listLabels } from '../../core/api/tasks';
import type { Label, Workspace } from '../../core/api/types';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import LabelChip from '../../core/components/LabelChip';
import { Button } from '../../core/components/ui/button';
import { useLoader } from '../../core/hooks/use-loader';
import { emitDataChanged } from '../../core/lib/refresh';
import { can } from '../../modules/team-workspace/index';
import LabelSheet from './LabelSheet';

export default function LabelSettings({ workspace }: { workspace: Workspace }) {
  const wid = workspace.id;
  const labelsState = useLoader(() => listLabels(wid), 'Không tải được nhãn.');
  const labels = labelsState.data ?? [];
  const [labelSheet, setLabelSheet] = useState<{ open: boolean; label: Label | null }>({ open: false, label: null });
  const [confirm, setConfirm] = useState<Label | null>(null);
  const [busy, setBusy] = useState(false);

  const canCreate = can(workspace.role, 'label.create');
  const canEdit = can(workspace.role, 'label.edit');
  const canDelete = can(workspace.role, 'label.delete');

  async function removeConfirmed() {
    if (!confirm) return;
    setBusy(true);
    try {
      await deleteLabel(wid, confirm.id);
      setConfirm(null);
      emitDataChanged();
      toast.success('Đã xoá nhãn.');
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Có lỗi, hãy thử lại.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="flex flex-col gap-4 rounded-card border border-border bg-surface p-5 shadow-card">
      <div>
        <h2 className="text-lg font-semibold">Nhãn</h2>
        <p className="mt-1 text-sm text-muted-foreground">Gắn nhãn để dễ tìm việc.</p>
      </div>
      {labels.length === 0 ? (
        <p data-test="team-settings-labels-empty" className="text-muted-foreground">Chưa có nhãn.</p>
      ) : (
        <ul className="divide-y divide-border">
          {labels.map((label) => (
            <li data-test="team-settings-label-row" data-id={label.id} key={label.id} className="flex flex-wrap items-center gap-3 py-2">
              <LabelChip name={label.name} color={label.color} />
              <span className="grow text-sm text-muted-foreground">{label.usage} việc</span>
              {canEdit && (
                <Button data-test="team-settings-label-edit" variant="outline" size="sm" onClick={() => setLabelSheet({ open: true, label })}>
                  Sửa
                </Button>
              )}
              {canDelete && (
                <Button data-test="team-settings-label-delete" variant="outline" size="sm" onClick={() => setConfirm(label)}>
                  Xoá
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {canCreate && (
        <div>
          <Button data-test="team-settings-add-label" variant="outline" onClick={() => setLabelSheet({ open: true, label: null })}>
            <Plus aria-hidden="true" />
            Thêm nhãn
          </Button>
        </div>
      )}
      <LabelSheet open={labelSheet.open} onOpenChange={(open) => setLabelSheet((state) => ({ ...state, open }))} workspaceId={wid} label={labelSheet.label} />
      <ConfirmDialog
        open={confirm !== null}
        title={`Xoá nhãn ${confirm?.name ?? ''}?`}
        message={`Nhãn sẽ được gỡ khỏi ${confirm?.usage ?? 0} việc. Không khôi phục được.`}
        confirmLabel="Xoá nhãn"
        destructive
        busy={busy}
        onCancel={() => setConfirm(null)}
        onConfirm={removeConfirmed}
      />
    </section>
  );
}
