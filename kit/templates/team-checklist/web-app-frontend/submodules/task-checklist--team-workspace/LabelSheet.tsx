import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { createLabelSchema, updateLabelSchema } from 'backend/contract';
import { createLabel, updateLabel } from '../../core/api/tasks';
import type { Label, LabelColor } from '../../core/api/types';
import ColorPicker from '../../core/components/ColorPicker';
import ErrorText from '../../core/components/ErrorText';
import LabelChip from '../../core/components/LabelChip';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import { Button } from '../../core/components/ui/button';
import { fieldErrors, focusField, serverErrorField } from '../../core/helpers/form-errors';
import { emitDataChanged } from '../../core/lib/refresh';
import { errorMessage } from '../../modules/team-workspace/index';

const FORM_ID = 'label-form';
const EDIT_FORM_SCHEMA = updateLabelSchema.required();
const FIELD_IDS = { name: 'label-name', color: 'label-color-option' };
const SERVER_FIELDS = {
  'Tên nhãn không được để trống.': 'name',
  'Tên nhãn tối đa 30 ký tự.': 'name',
  'Đã có nhãn tên này.': 'name',
  'Màu nhãn không hợp lệ.': 'color',
};
type Props = { open: boolean; onOpenChange: (open: boolean) => void; workspaceId: number; label: Label | null };

// Add (label = null) or edit a label: name, one of 8 colors, preview chip.
export default function LabelSheet({ open, onOpenChange, workspaceId, label }: Props) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<LabelColor>('blue');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setName(label?.name ?? '');
    setColor(label?.color ?? 'blue');
    setErrors({});
  }, [open, label]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const parsed = fieldErrors(label ? EDIT_FORM_SCHEMA : createLabelSchema, { name, color });
    if (!parsed.success) {
      setErrors(parsed.errors);
      focusField(parsed.firstField, FIELD_IDS);
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      if (label) await updateLabel(workspaceId, label.id, parsed.data);
      else await createLabel(workspaceId, parsed.data);
      emitDataChanged();
      toast.success(label ? 'Đã lưu nhãn.' : 'Đã thêm nhãn.');
      onOpenChange(false);
    } catch (caught) {
      const message = errorMessage(caught);
      const field = serverErrorField(message, SERVER_FIELDS);
      setErrors({ [field]: message });
      focusField(field, FIELD_IDS);
    } finally {
      setBusy(false);
    }
  }

  return (
    <RightSheet
      testId="label-sheet"
      open={open}
      onOpenChange={onOpenChange}
      title={label ? 'Sửa nhãn' : 'Thêm nhãn'}
      description="Đặt tên và chọn màu."
      dirty={name.trim() !== (label?.name ?? '') || color !== (label?.color ?? 'blue')}
      footer={
        <>
          <Button data-test="label-cancel" variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button data-test="label-submit" type="submit" form={FORM_ID} busy={busy} busyLabel="Đang lưu…">
            {label ? 'Lưu nhãn' : 'Thêm nhãn'}
          </Button>
        </>
      }
    >
      <form data-test="label-form" id={FORM_ID} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <TextField testId="label-name" label="Tên nhãn" value={name} autoComplete="off" placeholder="Ví dụ: Khách hàng" error={errors.name} onChange={(event) => { setName(event.target.value); setErrors((previous) => ({ ...previous, name: undefined })); }} />
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium">Màu nhãn</p>
          <ColorPicker testId="label-color" label="Màu nhãn" value={color} errorId={errors.color ? 'label-color-error' : undefined} onChange={(next) => { setColor(next); setErrors((previous) => ({ ...previous, color: undefined })); }} />
          {errors.color && <ErrorText id="label-color-error" testId="label-color-error" variant="field">{errors.color}</ErrorText>}
        </div>
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium">Xem trước</p>
          <div data-test="label-preview">
            <LabelChip name={name.trim() || 'Tên nhãn'} color={color} />
          </div>
        </div>
        {errors.form && <ErrorText testId="label-error">{errors.form}</ErrorText>}
      </form>
    </RightSheet>
  );
}
