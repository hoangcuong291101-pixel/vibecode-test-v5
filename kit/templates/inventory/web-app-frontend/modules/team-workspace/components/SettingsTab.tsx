import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { CONFIRMATION_MISMATCH, deleteWorkspaceSchemaFor, updateWorkspaceSchema } from "backend/contract";
import { deleteWorkspace, updateWorkspace } from "../../../core/api/workspaces";
import type { LabelColor, Workspace } from "../../../core/api/types";
import ColorPicker from "../../../core/components/ColorPicker";
import ErrorText from "../../../core/components/ErrorText";
import TeamSwatch from "../../../core/components/TeamSwatch";
import TextField from "../../../core/components/TextField";
import { COLOR_NAMES } from "../../../core/components/label-colors";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "../../../core/components/ui/alert-dialog";
import { Button } from "../../../core/components/ui/button";
import { fieldErrors, focusField, serverErrorField } from "../../../core/helpers/form-errors";
import { getTeamSettingsSections } from "../../../core/hooks";
import { emitDataChanged } from "../../../core/lib/refresh";
import { navigate } from "../../../core/router";
import { can } from '../roles';
import { errorMessage } from '../format';

const INFO_FIELDS = { name: 'team-settings-name', color: 'team-settings-color-option' };
const DELETE_FIELDS = { confirmName: 'team-delete-name' };
const INFO_SERVER_FIELDS = {
  'Tên nhóm không được để trống.': 'name',
  'Tên nhóm tối đa 60 ký tự.': 'name',
  'Màu nhóm không hợp lệ.': 'color',
};
const DELETE_SERVER_FIELDS = { [CONFIRMATION_MISMATCH]: 'confirmName' };

function Block({ title, hint, children, danger = false }: { title: string; hint: string; children: React.ReactNode; danger?: boolean }) {
  return (
    <section className={`flex flex-col gap-3 rounded-card border bg-surface p-5 ${danger ? 'border-destructive' : 'border-border'}`}>
      <div>
        <h2 className="text-lg font-semibold">{title}</h2>
        <p className="text-sm text-muted-foreground">{hint}</p>
      </div>
      {children}
    </section>
  );
}

export default function SettingsTab({ workspace }: { workspace: Workspace }) {
  const wid = workspace.id;
  const isOwner = can(workspace.role, 'workspace.edit');
  const extraSections = getTeamSettingsSections();

  const [name, setName] = useState(workspace.name);
  const [color, setColor] = useState<LabelColor>(workspace.color);
  const [infoErrors, setInfoErrors] = useState<Record<string, string | undefined>>({});
  const [saving, setSaving] = useState(false);

  const [confirmBusy, setConfirmBusy] = useState(false);

  const [deleting, setDeleting] = useState(false);
  const [deleteErrors, setDeleteErrors] = useState<Record<string, string | undefined>>({});

  useEffect(() => {
    setName(workspace.name);
    setColor(workspace.color);
  }, [workspace.name, workspace.color]);

  async function saveInfo(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    const parsed = fieldErrors(updateWorkspaceSchema, { name, color });
    if (!parsed.success) {
      setInfoErrors(parsed.errors);
      focusField(parsed.firstField, INFO_FIELDS);
      return;
    }
    setSaving(true);
    setInfoErrors({});
    try {
      await updateWorkspace(wid, parsed.data);
      emitDataChanged();
      toast.success('Đã lưu.');
    } catch (caught) {
      const message = errorMessage(caught);
      const field = serverErrorField(message, INFO_SERVER_FIELDS);
      setInfoErrors({ [field]: message });
      focusField(field, INFO_FIELDS);
    } finally {
      setSaving(false);
    }
  }

  async function removeTeam(confirmName: string) {
    if (confirmBusy) return;
    setConfirmBusy(true);
    setDeleteErrors({});
    try {
      await deleteWorkspace(wid, confirmName);
      toast.success('Đã xoá nhóm.');
      setDeleting(false);
      emitDataChanged();
      navigate('/');
    } catch (caught) {
      const message = errorMessage(caught);
      const field = serverErrorField(message, DELETE_SERVER_FIELDS);
      setDeleteErrors({ [field]: message });
      focusField(field, DELETE_FIELDS);
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <div data-test="team-settings-grid" className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div data-test="team-settings-left" className="flex min-w-0 flex-col gap-6">
        <Block title="Thông tin nhóm" hint="Tên và màu của nhóm.">
          {isOwner ? (
            <form data-test="team-settings-form" onSubmit={saveInfo} noValidate className="flex max-w-md flex-col gap-4">
              <TextField testId="team-settings-name" label="Tên nhóm" placeholder="Ví dụ: Phòng Marketing" value={name} autoComplete="off" error={infoErrors.name} onChange={(event) => { setName(event.target.value); setInfoErrors((previous) => ({ ...previous, name: undefined })); }} />
              <div className="flex flex-col gap-1.5">
                <p className="text-sm font-medium">Màu nhóm</p>
                <ColorPicker testId="team-settings-color" label="Màu nhóm" value={color} errorId={infoErrors.color ? 'team-settings-color-error' : undefined} onChange={(next) => { setColor(next); setInfoErrors((previous) => ({ ...previous, color: undefined })); }} />
                {infoErrors.color && <ErrorText id="team-settings-color-error" testId="team-settings-color-error" variant="field">{infoErrors.color}</ErrorText>}
              </div>
              {infoErrors.form && <ErrorText testId="team-settings-error">{infoErrors.form}</ErrorText>}
              <div>
                <Button data-test="team-settings-save" type="submit" busy={saving} busyLabel="Đang lưu…">
                  Lưu thay đổi
                </Button>
              </div>
            </form>
          ) : (
            <>
              <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
                <dt className="text-muted-foreground">Tên nhóm</dt>
                <dd>{workspace.name}</dd>
                <dt className="text-muted-foreground">Màu nhóm</dt>
                <dd className="inline-flex items-center gap-2">
                  <TeamSwatch color={workspace.color} /> {COLOR_NAMES[workspace.color]}
                </dd>
              </dl>
              <p className="text-sm text-muted-foreground">Chỉ Chủ nhóm đổi được tên và màu.</p>
            </>
          )}
        </Block>

        {isOwner && (
          <Block title="Xoá nhóm" hint="Xoá nhóm là xoá luôn mọi việc và nhãn trong nhóm. Không khôi phục được." danger>
            <div>
              <Button
                variant="destructive"
                data-test="team-settings-delete-team"
                onClick={() => {
                  setDeleteErrors({});
                  setDeleting(true);
                }}
              >
                <Trash2 aria-hidden="true" />
                Xoá nhóm
              </Button>
            </div>
          </Block>
        )}
      </div>
      {extraSections.length > 0 && (
        <div data-test="team-settings-right" className="flex min-w-0 flex-col gap-6">
          {extraSections.map((section) => (
            <div key={section.id}>{section.render({ workspace })}</div>
          ))}
        </div>
      )}

      <ConfirmDialogTyped
        key={String(deleting)}
        open={deleting}
        teamName={workspace.name}
        busy={confirmBusy}
        errors={deleteErrors}
        onClearNameError={() => setDeleteErrors((previous) => ({ ...previous, confirmName: undefined }))}
        onConfirm={removeTeam}
        onCancel={() => setDeleting(false)}
      />
    </div>
  );
}

// "Xoá nhóm": the owner must type the team name again. ConfirmDialog has no input, so this one adds a field.

type TypedProps = {
  open: boolean;
  teamName: string;
  busy: boolean;
  errors: Record<string, string | undefined>;
  onClearNameError: () => void;
  onConfirm: (name: string) => void;
  onCancel: () => void;
};

function ConfirmDialogTyped({ open, teamName, busy, errors, onClearNameError, onConfirm, onCancel }: TypedProps) {
  const [typed, setTyped] = useState('');
  const [attempted, setAttempted] = useState(false);
  const parsed = fieldErrors(deleteWorkspaceSchemaFor(teamName), { confirmName: typed });
  const nameError = errors.confirmName ?? (attempted && !parsed.success ? parsed.errors.confirmName : undefined);

  function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!parsed.success) {
      setAttempted(true);
      focusField(parsed.firstField, DELETE_FIELDS);
      return;
    }
    onConfirm(parsed.data.confirmName);
  }

  return (
    <AlertDialog open={open} onOpenChange={(next) => !next && !busy && onCancel()}>
      <AlertDialogContent data-test="team-delete-dialog">
        <AlertDialogHeader>
          <AlertDialogTitle>Xoá nhóm {teamName}?</AlertDialogTitle>
          <AlertDialogDescription>Mọi việc và nhãn của nhóm sẽ mất. Không khôi phục được.</AlertDialogDescription>
        </AlertDialogHeader>
        <form data-test="team-delete-form" onSubmit={submit} noValidate className="flex flex-col gap-4">
          <TextField
            testId="team-delete-name"
            placeholder="Nhập lại tên nhóm"
            label={`Gõ lại tên nhóm "${teamName}" để xác nhận`}
            value={typed}
            autoComplete="off"
            error={nameError}
            onBlur={() => { if (typed) setAttempted(true); }}
            onChange={(event) => {
              setTyped(event.target.value);
              setAttempted(false);
              onClearNameError();
            }}
          />
          {errors.form && <ErrorText testId="team-delete-error">{errors.form}</ErrorText>}
          <AlertDialogFooter>
            <AlertDialogCancel data-test="team-delete-cancel" disabled={busy}>Huỷ</AlertDialogCancel>
            <Button data-test="team-delete-submit" type="submit" variant="destructive" disabled={!parsed.success} busy={busy} busyLabel="Đang xoá…">
              Xoá vĩnh viễn
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
