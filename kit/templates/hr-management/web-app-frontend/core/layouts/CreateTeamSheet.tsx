import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { toast } from 'sonner';
import { createWorkspaceSchema } from 'backend/contract';
import { ApiError } from '../api/client';
import { createWorkspace } from '../api/workspaces';
import type { LabelColor } from '../api/types';
import ColorPicker from '../components/ColorPicker';
import ErrorText from '../components/ErrorText';
import RightSheet from '../components/RightSheet';
import TextField from '../components/TextField';
import { Button } from '../components/ui/button';
import { fieldErrors, focusField, serverErrorField } from '../helpers/form-errors';
import { emitDataChanged } from '../lib/refresh';
import { navigate } from '../router';

const FORM_ID = 'create-team-form';
const FIELD_IDS = { name: 'create-team-name', color: 'create-team-color-option' };
const SERVER_FIELDS = {
  'Tên nhóm không được để trống.': 'name',
  'Tên nhóm tối đa 60 ký tự.': 'name',
  'Màu nhóm không hợp lệ.': 'color',
};
const DEFAULT_COLOR: LabelColor = 'blue';

type CreateTeamSheetProps = { open: boolean; onOpenChange: (open: boolean) => void };

// "Tạo nhóm": name + one of 8 colors. On success the person becomes the owner and lands on the team page.
export default function CreateTeamSheet({ open, onOpenChange }: CreateTeamSheetProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<LabelColor>(DEFAULT_COLOR);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [busy, setBusy] = useState(false);

  // Start from an empty form every time the sheet opens.
  useEffect(() => {
    if (!open) return;
    setName('');
    setColor(DEFAULT_COLOR);
    setErrors({});
  }, [open]);

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const values = { name, color };
    const parsed = fieldErrors(createWorkspaceSchema, values);
    if (!parsed.success) {
      setErrors(parsed.errors);
      focusField(parsed.firstField, FIELD_IDS);
      return;
    }
    setBusy(true);
    setErrors({});
    try {
      const team = await createWorkspace(parsed.data);
      emitDataChanged();
      toast.success('Đã tạo nhóm.');
      onOpenChange(false);
      navigate(`/teams/${team.id}`);
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : 'Có lỗi, hãy thử lại.';
      const field = serverErrorField(message, SERVER_FIELDS);
      setErrors({ [field]: message });
      focusField(field, FIELD_IDS);
    } finally {
      setBusy(false);
    }
  }

  return (
    <RightSheet
      testId="create-team-sheet"
      open={open}
      onOpenChange={onOpenChange}
      title="Tạo nhóm"
      description="Đặt tên và chọn màu."
      dirty={name.trim() !== ''}
      footer={
        <>
          <Button data-test="create-team-cancel" variant="outline" onClick={() => onOpenChange(false)}>
            Huỷ
          </Button>
          <Button data-test="create-team-submit" type="submit" form={FORM_ID} busy={busy} busyLabel="Đang tạo…">
            Tạo nhóm
          </Button>
        </>
      }
    >
      <form data-test="create-team-form" id={FORM_ID} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
        <TextField testId="create-team-name" label="Tên nhóm" value={name} autoComplete="off" placeholder="Ví dụ: Phòng Marketing" error={errors.name} onChange={(event) => { setName(event.target.value); setErrors((previous) => ({ ...previous, name: undefined })); }} />
        <div className="flex flex-col gap-1.5">
          <p className="text-sm font-medium text-foreground">Màu nhóm</p>
          <ColorPicker testId="create-team-color" label="Màu nhóm" value={color} errorId={errors.color ? 'create-team-color-error' : undefined} onChange={(next) => { setColor(next); setErrors((previous) => ({ ...previous, color: undefined })); }} />
          {errors.color && <ErrorText id="create-team-color-error" testId="create-team-color-error" variant="field">{errors.color}</ErrorText>}
        </div>
        {errors.form && <ErrorText testId="create-team-error">{errors.form}</ErrorText>}
      </form>
    </RightSheet>
  );
}
