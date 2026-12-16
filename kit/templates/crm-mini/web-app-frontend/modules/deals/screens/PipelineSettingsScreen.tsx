import { useCallback, useEffect, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError } from '../../../core/api/client';
import type { LabelColor, Role } from '../../../core/api/types';
import ColorPicker from '../../../core/components/ColorPicker';
import ErrorText from '../../../core/components/ErrorText';
import LabelChip from '../../../core/components/LabelChip';
import PageHeader from '../../../core/components/PageHeader';
import { Button } from '../../../core/components/ui/button';
import { Input } from '../../../core/components/ui/input';
import { createLabel, deleteLabel, listLabels, type LabelDto } from '../../contacts/index';
import { createStage, deleteStage, listStages, reorderStages, updateStage, type StageDto } from '../deals.api';
import { canManagePipeline } from '../deals-ui';

type PipelineSettingsScreenProps = {
  workspaceId: number;
  role: Role;
};

export default function PipelineSettingsScreen({ workspaceId, role }: PipelineSettingsScreenProps) {
  const [stages, setStages] = useState<StageDto[]>([]);
  const [labels, setLabels] = useState<LabelDto[]>([]);
  const [newStageName, setNewStageName] = useState('');
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState<LabelColor>('teal');
  const [stageError, setStageError] = useState('');
  const [labelError, setLabelError] = useState('');

  const allowed = canManagePipeline(role);

  const load = useCallback(async () => {
    const [st, lb] = await Promise.all([listStages(workspaceId), listLabels(workspaceId)]);
    setStages(st);
    setLabels(lb);
  }, [workspaceId]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!allowed) {
    return (
      <div className="rounded-card border border-border bg-card p-6 text-sm text-muted-foreground">
        Chỉ quản lý hoặc chủ nhóm mới được thiết lập giai đoạn và nhãn.
      </div>
    );
  }

  const openStages = stages.filter((s) => s.kind === 'open');
  const closedStages = stages.filter((s) => s.kind !== 'open');

  async function handleAddStage() {
    if (!newStageName.trim()) {
      setStageError('Vui lòng nhập tên giai đoạn.');
      return;
    }
    setStageError('');
    try {
      await createStage(workspaceId, newStageName.trim());
      setNewStageName('');
      await load();
    } catch (err) {
      setStageError(err instanceof ApiError ? err.message : 'Không thể thêm giai đoạn.');
    }
  }

  async function handleRenameStage(stageId: number, name: string) {
    if (!name.trim()) return;
    try {
      await updateStage(workspaceId, stageId, name.trim());
      toast.success('Đã cập nhật tên giai đoạn');
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không thể đổi tên giai đoạn.');
    }
  }

  async function handleMoveStage(idx: number, dir: -1 | 1) {
    const nextIdx = idx + dir;
    if (nextIdx < 0 || nextIdx >= openStages.length) return;
    const ids = openStages.map((s) => s.id);
    const [moved] = ids.splice(idx, 1);
    ids.splice(nextIdx, 0, moved);
    const updated = await reorderStages(workspaceId, ids);
    setStages(updated);
  }

  async function handleDeleteStage(stageId: number) {
    try {
      await deleteStage(workspaceId, stageId);
      await load();
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Không thể xoá giai đoạn.');
    }
  }

  async function handleAddLabel() {
    if (!newLabelName.trim()) {
      setLabelError('Vui lòng nhập tên nhãn.');
      return;
    }
    setLabelError('');
    try {
      await createLabel(workspaceId, { name: newLabelName.trim(), color: newLabelColor });
      setNewLabelName('');
      await load();
    } catch (err) {
      setLabelError(err instanceof ApiError ? err.message : 'Không thể thêm nhãn.');
    }
  }

  async function handleDeleteLabel(labelId: number) {
    await deleteLabel(workspaceId, labelId);
    await load();
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Giai đoạn & nhãn" subtitle="Tuỳ chỉnh cột phễu bán hàng và nhãn phân loại khách hàng" />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="space-y-4 rounded-card border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Giai đoạn cơ hội</h2>
          <div className="flex gap-2">
            <Input
              data-test="stage-new-name"
              value={newStageName}
              onChange={(e) => setNewStageName(e.target.value)}
              placeholder="Tên giai đoạn mở mới..."
            />
            <Button type="button" data-test="stage-add" onClick={() => void handleAddStage()}>
              <Plus className="size-4" />
              Thêm
            </Button>
          </div>
          {stageError ? <ErrorText variant="field">{stageError}</ErrorText> : null}

          <ul className="space-y-2">
            {openStages.map((st, idx) => (
              <li key={st.id} className="flex items-center gap-2 rounded-ui border border-border bg-page/50 p-2">
                <Input
                  aria-label={`Tên giai đoạn ${st.name}`}
                  data-test={`stage-name-${st.id}`}
                  defaultValue={st.name}
                  onBlur={(e) => {
                    if (e.target.value.trim() !== st.name) void handleRenameStage(st.id, e.target.value);
                  }}
                />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Đưa giai đoạn lên"
                  data-test={`stage-up-${st.id}`}
                  disabled={idx === 0}
                  onClick={() => void handleMoveStage(idx, -1)}
                >
                  <ArrowUp className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Đưa giai đoạn xuống"
                  data-test={`stage-down-${st.id}`}
                  disabled={idx === openStages.length - 1}
                  onClick={() => void handleMoveStage(idx, 1)}
                >
                  <ArrowDown className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Xoá giai đoạn"
                  data-test={`stage-delete-${st.id}`}
                  onClick={() => void handleDeleteStage(st.id)}
                >
                  <Trash2 className="size-4 text-danger" />
                </Button>
              </li>
            ))}
            {closedStages.map((st) => (
              <li key={st.id} className="flex items-center gap-2 rounded-ui border border-dashed border-border p-2">
                <Input
                  aria-label={`Tên giai đoạn ${st.name}`}
                  data-test={`stage-name-${st.id}`}
                  defaultValue={st.name}
                  onBlur={(e) => {
                    if (e.target.value.trim() !== st.name) void handleRenameStage(st.id, e.target.value);
                  }}
                />
                <span className="px-2 text-xs text-muted-foreground">{st.kind === 'won' ? 'Thắng' : 'Thua'}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-4 rounded-card border border-border bg-card p-5">
          <h2 className="text-base font-semibold">Nhãn khách hàng</h2>
          <div className="space-y-3">
            <div className="flex gap-2">
              <Input
                data-test="label-new-name"
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
                placeholder="Tên nhãn mới..."
              />
              <Button type="button" data-test="label-add" onClick={() => void handleAddLabel()}>
                <Plus className="size-4" />
                Thêm
              </Button>
            </div>
            <ColorPicker value={newLabelColor} onChange={setNewLabelColor} label="Màu nhãn" testId="label-color" />
            {labelError ? <ErrorText variant="field">{labelError}</ErrorText> : null}
          </div>

          <ul className="space-y-2">
            {labels.map((lb) => (
              <li key={lb.id} className="flex items-center justify-between rounded-ui border border-border p-2.5">
                <LabelChip name={lb.name} color={lb.color} />
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Xoá nhãn"
                  data-test={`label-delete-${lb.id}`}
                  onClick={() => void handleDeleteLabel(lb.id)}
                >
                  <Trash2 className="size-4 text-danger" />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
