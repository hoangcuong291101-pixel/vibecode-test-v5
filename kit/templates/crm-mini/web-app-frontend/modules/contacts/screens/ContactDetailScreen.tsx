import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ArrowLeft, Mail, Pencil, Phone, Trash2 } from 'lucide-react';
import type { NoteType } from 'backend/contract';
import { ApiError } from '../../../core/api/client';
import type { Member, Role } from '../../../core/api/types';
import Avatar from '../../../core/components/Avatar';
import ConfirmDialog from '../../../core/components/ConfirmDialog';
import ErrorText from '../../../core/components/ErrorText';
import LabelChip from '../../../core/components/LabelChip';
import { Button } from '../../../core/components/ui/button';
import { formatVietnamDateTime } from '../../../core/helpers/dates';
import { fieldErrors } from '../../../core/helpers/form-errors';
import { navigate } from '../../../core/router';
import {
  createContactNote,
  deleteContact,
  deleteContactNote,
  getContact,
  listContactNotes,
  listLabels,
  type ContactDto,
  type ContactNoteDto,
  type LabelDto,
} from '../contacts.api';
import { canEditContact, canEditNote, formatDeleteContactError, noteFormSchema } from '../contacts-ui';
import ContactSheet from '../components/ContactSheet';

type ContactDetailScreenProps = {
  workspaceId: number;
  contactId: number;
  currentUserId: number;
  role: Role;
  members: Member[];
  extraSidebar?: ReactNode;
};

const NOTE_LABELS: Record<NoteType, string> = {
  call: 'Gọi điện',
  meeting: 'Gặp mặt',
  other: 'Khác',
};

export default function ContactDetailScreen({
  workspaceId,
  contactId,
  currentUserId,
  role,
  members,
  extraSidebar,
}: ContactDetailScreenProps) {
  const [contact, setContact] = useState<ContactDto | null>(null);
  const [notes, setNotes] = useState<ContactNoteDto[]>([]);
  const [labels, setLabels] = useState<LabelDto[]>([]);
  const [noteType, setNoteType] = useState<NoteType>('call');
  const [noteContent, setNoteContent] = useState('');
  const [noteError, setNoteError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [c, n, l] = await Promise.all([
      getContact(workspaceId, contactId),
      listContactNotes(workspaceId, contactId),
      listLabels(workspaceId),
    ]);
    setContact(c);
    setNotes(n);
    setLabels(l);
  }, [workspaceId, contactId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleAddNote() {
    const parsed = fieldErrors(noteFormSchema, { type: noteType, content: noteContent });
    if (!parsed.success) {
      setNoteError(parsed.errors.content ?? 'Ghi chú không hợp lệ.');
      return;
    }
    setNoteError('');
    setBusy(true);
    try {
      const created = await createContactNote(workspaceId, contactId, parsed.data);
      setNotes((prev) => [created, ...prev]);
      setNoteContent('');
    } catch (err) {
      setNoteError(err instanceof ApiError ? err.message : 'Không thể thêm ghi chú.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteNote(noteId: number) {
    await deleteContactNote(workspaceId, contactId, noteId);
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  }

  async function handleDeleteContact() {
    setBusy(true);
    setDeleteError('');
    try {
      await deleteContact(workspaceId, contactId);
      setDeleteOpen(false);
      navigate('/contacts');
    } catch (err) {
      const status = err instanceof ApiError ? err.status : 500;
      const message = err instanceof ApiError ? err.message : '';
      setDeleteError(formatDeleteContactError(status, message));
    } finally {
      setBusy(false);
    }
  }

  if (!contact) {
    return <div className="py-12 text-center text-sm text-muted-foreground">Đang tải hồ sơ khách hàng…</div>;
  }

  const editable = canEditContact(role, currentUserId, contact.ownerId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" data-test="contact-back" onClick={() => navigate('/contacts')}>
          <ArrowLeft className="size-4" />
          Danh sách khách hàng
        </Button>
        {editable ? (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" data-test="contact-edit" onClick={() => setEditOpen(true)}>
              <Pencil className="size-4" />
              Sửa
            </Button>
            <Button variant="destructive" size="sm" data-test="contact-delete" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="size-4" />
              Xoá
            </Button>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <div className="rounded-card border border-border bg-card p-4">
            <h2 className="mb-3 text-base font-semibold">Thêm ghi chú chăm sóc</h2>
            <div className="mb-3 flex gap-2">
              {(['call', 'meeting', 'other'] as const).map((t) => (
                <Button
                  key={t}
                  type="button"
                  size="sm"
                  data-test={`note-type-${t}`}
                  variant={noteType === t ? 'default' : 'outline'}
                  onClick={() => setNoteType(t)}
                >
                  {NOTE_LABELS[t]}
                </Button>
              ))}
            </div>
            <textarea
              data-test="note-content"
              value={noteContent}
              onChange={(e) => setNoteContent(e.target.value)}
              placeholder="Ghi lại nội dung cuộc gọi, cuộc gặp hoặc phản hồi của khách..."
              rows={3}
              className="w-full rounded-ui border border-border bg-field px-3 py-2 text-sm outline-none focus:border-focus"
            />
            {noteError ? <ErrorText variant="field">{noteError}</ErrorText> : null}
            <div className="mt-3 flex justify-end">
              <Button type="button" size="sm" data-test="note-submit" onClick={handleAddNote} disabled={busy}>
                Lưu ghi chú
              </Button>
            </div>
          </div>

          <div className="rounded-card border border-border bg-card p-4">
            <h2 className="mb-3 text-base font-semibold">Lịch sử chăm sóc ({notes.length})</h2>
            {notes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có ghi chú nào.</p>
            ) : (
              <ul className="space-y-3">
                {notes.map((n) => (
                  <li key={n.id} className="rounded-ui border border-border bg-page/50 p-3">
                    <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <div className="flex items-center gap-2">
                        <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-foreground">{NOTE_LABELS[n.type]}</span>
                        <span>{n.authorName}</span>
                        <span>•</span>
                        <span>{formatVietnamDateTime(n.notedAt)}</span>
                      </div>
                      {canEditNote(role, currentUserId, n.authorId) ? (
                        <button
                          type="button"
                          data-test={`note-delete-${n.id}`}
                          onClick={() => void handleDeleteNote(n.id)}
                          className="text-danger hover:underline"
                        >
                          Xoá
                        </button>
                      ) : null}
                    </div>
                    <p className="whitespace-pre-wrap text-sm text-foreground">{n.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-card border border-border bg-card p-4">
            <h1 className="text-xl font-semibold text-foreground">{contact.name}</h1>
            {contact.company ? <p className="mt-0.5 text-sm text-muted-foreground">{contact.company}</p> : null}
            <div className="mt-3 flex flex-wrap gap-1">
              {contact.labels.map((lb) => (
                <LabelChip key={lb.id} name={lb.name} color={lb.color} />
              ))}
            </div>
            <div className="mt-4 space-y-2 border-t border-border pt-3 text-sm">
              <div className="flex items-center gap-2 text-muted-foreground">
                <Phone className="size-4" />
                <span>{contact.phone || 'Chưa có SĐT'}</span>
              </div>
              <div className="flex items-center gap-2 text-muted-foreground">
                <Mail className="size-4" />
                <span>{contact.email || 'Chưa có email'}</span>
              </div>
              <div className="flex items-center gap-2 pt-1">
                <Avatar user={{ id: contact.ownerId, displayName: contact.ownerName, avatarUrl: contact.ownerAvatarUrl }} size="sm" />
                <span>
                  {contact.ownerName}
                  {contact.ownerLeft ? <span className="ml-1 text-xs text-danger">(đã rời nhóm)</span> : null}
                </span>
              </div>
            </div>
          </div>
          {extraSidebar}
        </aside>
      </div>

      {editOpen ? (
        <ContactSheet
          key={contact.id}
          open={editOpen}
          onOpenChange={setEditOpen}
          workspaceId={workspaceId}
          role={role}
          currentUserId={currentUserId}
          members={members}
          labels={labels}
          contact={contact}
          onSaved={(updated) => setContact(updated)}
        />
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        title="Xoá khách hàng?"
        message={`Khách hàng "${contact.name}" cùng toàn bộ ghi chú và nhắc việc liên quan sẽ bị xoá vĩnh viễn.`}
        busy={busy}
        error={deleteError}
        onConfirm={() => void handleDeleteContact()}
        onCancel={() => {
          setDeleteError('');
          setDeleteOpen(false);
        }}
      />
    </div>
  );
}
