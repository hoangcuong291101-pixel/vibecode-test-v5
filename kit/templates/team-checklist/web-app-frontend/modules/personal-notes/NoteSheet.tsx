import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import { createNoteSchema } from 'backend/contract';
import { ApiError } from '../../core/api/client';
import { createNote, deleteNote, updateNote } from './notes-api';
import type { Note } from '../../core/api/types';
import ConfirmDialog from '../../core/components/ConfirmDialog';
import ErrorText from '../../core/components/ErrorText';
import RightSheet from '../../core/components/RightSheet';
import TextField from '../../core/components/TextField';
import { Button } from '../../core/components/ui/button';
import { fieldErrors, focusField, serverErrorField } from '../../core/helpers/form-errors';

const FORM_ID = 'note-form';
const NOTE_FIELDS = { title: 'note-title', body: 'note-body' };
const SERVER_ERRORS = {
  'Tiêu đề không được để trống.': 'title',
  'Tiêu đề tối đa 120 ký tự.': 'title',
  'Nội dung tối đa 5000 ký tự.': 'body',
} as const;

type NoteSheetProps = {
  // 'new' = add, a Note = edit, null = closed.
  note: Note | 'new' | null;
  onClose: () => void;
  onSaved: (message: string) => void;
};

export default function NoteSheet({ note, onClose, onSaved }: NoteSheetProps) {
  const existing = note !== null && note !== 'new' ? note : null;
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const writeInProgress = useRef(false);
  const [busy, setBusy] = useState(false);
  const [asking, setAsking] = useState(false);
  // Keeps the heading while the sheet slides out (note is already null then).
  const [lastNote, setLastNote] = useState<Note | 'new' | null>(null);
  if (note !== null && note !== lastNote) setLastNote(note);
  const heading = (note ?? lastNote) !== null && (note ?? lastNote) !== 'new' ? 'Sửa ghi chú' : 'Thêm ghi chú';

  useEffect(() => {
    if (note === null) return;
    setTitle(existing?.title ?? '');
    setBody(existing?.body ?? '');
    setErrors({});
    setAsking(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset form state when sheet opens or note changes
  }, [note]);

  const dirty = note !== null && (title !== (existing?.title ?? '') || body !== (existing?.body ?? ''));

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (writeInProgress.current) return;
    // Both versions of the sheet send a complete title and body.
    const checked = fieldErrors(createNoteSchema, { title, body });
    if (!checked.success) {
      setErrors(checked.errors);
      focusField(checked.firstField, NOTE_FIELDS);
      return;
    }
    writeInProgress.current = true;
    setBusy(true);
    setErrors({});
    try {
      if (existing) await updateNote(existing.id, checked.data);
      else await createNote(checked.data);
      onSaved(existing ? 'Đã lưu ghi chú.' : 'Đã thêm ghi chú.');
    } catch (caught) {
      const message = caught instanceof ApiError ? caught.message : 'Có lỗi, hãy thử lại.';
      setErrors({ [serverErrorField(message, SERVER_ERRORS)]: message });
    } finally {
      writeInProgress.current = false;
      setBusy(false);
    }
  }

  async function handleDelete() {
    if (!existing || writeInProgress.current) return;
    writeInProgress.current = true;
    setBusy(true);
    try {
      await deleteNote(existing.id);
      setAsking(false);
      onSaved('Đã xoá ghi chú.');
    } catch (caught) {
      setErrors({ form: caught instanceof ApiError ? caught.message : 'Có lỗi, hãy thử lại.' });
      setAsking(false);
    } finally {
      writeInProgress.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <RightSheet
        testId="note-sheet"
        open={note !== null}
        onOpenChange={(open) => !open && onClose()}
        title={heading}
        description="Chỉ mình bạn thấy."
        dirty={dirty}
        footer={
          <>
            {existing && (
              <Button data-test="note-delete" variant="destructive" onClick={() => setAsking(true)} disabled={busy}>
                Xoá
              </Button>
            )}
            <Button data-test="note-save" type="submit" form={FORM_ID} busy={busy} busyLabel="Đang lưu…">
              Lưu
            </Button>
          </>
        }
      >
        <form data-test="note-form" id={FORM_ID} onSubmit={handleSubmit} noValidate className="flex flex-col gap-4">
          <TextField
            testId="note-title"
            label="Tiêu đề"
            placeholder="Ví dụ: Ý tưởng cho buổi họp"
            value={title}
            autoComplete="off"
            error={errors.title}
            onChange={(event) => {
              setTitle(event.target.value);
              setErrors((current) => ({ ...current, title: undefined }));
            }}
          />
          <TextField
            testId="note-body"
            label="Nội dung"
            placeholder="Viết nội dung ghi chú"
            multiline
            value={body}
            rows={12}
            error={errors.body}
            onChange={(event) => {
              setBody(event.target.value);
              setErrors((current) => ({ ...current, body: undefined }));
            }}
          />
          {errors.form && <ErrorText testId="note-error">{errors.form}</ErrorText>}
        </form>
      </RightSheet>
      <ConfirmDialog
        open={asking}
        title="Xoá ghi chú này?"
        message="Xoá rồi không khôi phục được."
        busy={busy}
        onConfirm={handleDelete}
        onCancel={() => setAsking(false)}
      />
    </>
  );
}
