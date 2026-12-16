// Adapted from greatstack-pm (MIT): src/pages/TaskDetails.jsx (comments)
import { useEffect, useId, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { addCommentSchema, editCommentSchema } from 'backend/contract';
import { INVALID_DATA } from 'backend/contract';
import { createComment, deleteComment, listComments, updateComment } from '../../../core/api/tasks';
import type { Comment, UploadedFile } from '../../../core/api/types';
import Avatar from '../../../core/components/Avatar';
import ConfirmDialog from '../../../core/components/ConfirmDialog';
import ErrorText from '../../../core/components/ErrorText';
import ImageLightbox from '../../../core/components/ImageLightbox';
import { ImageUpload } from '../../file-upload/index';
import { Button } from '../../../core/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '../../../core/components/ui/dropdown-menu';
import { Textarea } from '../../../core/components/ui/input';
import { fieldErrors, focusField, serverErrorField } from '../../../core/helpers/form-errors';
import { useAuth } from '../../auth/index';
import { relativeTime } from './date-utils';

type CommentSectionProps = {
  workspaceId: number;
  taskId: number;
  // Called after a comment is added or removed, so the parent can update the count.
  onCountChange: (count: number) => void;
};

const DRAFT_FIELDS = { body: 'comments-input', fileIds: 'comment-image-add' };
const EDIT_FIELDS = { body: 'comments-edit-input' };
const DRAFT_SERVER_ERRORS = {
  'Nhập bình luận hoặc gắn ảnh.': 'body',
  'Bình luận tối đa 2000 ký tự.': 'body',
  'Mỗi bình luận tối đa 4 ảnh.': 'fileIds',
  [INVALID_DATA]: 'fileIds',
} as const;

function errorText(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

// Oldest first, then the compose box at the bottom.
export default function CommentSection({ workspaceId, taskId, onCountChange }: CommentSectionProps) {
  const { user } = useAuth();
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [loadError, setLoadError] = useState('');
  const [draft, setDraft] = useState('');
  const [draftErrors, setDraftErrors] = useState<Record<string, string | undefined>>({});
  const draftErrorId = useId();
  const editErrorId = useId();
  const writeInProgress = useRef(false);
  const [sending, setSending] = useState(false);
  const [images, setImages] = useState<UploadedFile[]>([]);
  const [uploading, setUploading] = useState(false);
  const [viewer, setViewer] = useState<{ comment: Comment; index: number } | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [editError, setEditError] = useState<string>();
  const [savingEdit, setSavingEdit] = useState(false);
  const [removing, setRemoving] = useState<Comment | null>(null);
  const [removeBusy, setRemoveBusy] = useState(false);

  useEffect(() => {
    let alive = true;
    listComments(workspaceId, taskId).then(
      (items) => {
        if (alive) setComments([...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id));
      },
      (error: unknown) => {
        if (alive) setLoadError(errorText(error, 'Không tải được bình luận.'));
      },
    );
    return () => {
      alive = false;
    };
  }, [workspaceId, taskId]);

  function replace(next: Comment[]) {
    setComments(next);
    onCountChange(next.length);
  }

  async function send() {
    if (writeInProgress.current || uploading) return;
    const checked = fieldErrors(addCommentSchema, { body: draft, fileIds: images.map((image) => image.id) });
    if (!checked.success) {
      setDraftErrors(checked.errors);
      focusField(checked.firstField, DRAFT_FIELDS);
      return;
    }
    writeInProgress.current = true;
    setSending(true);
    setDraftErrors({});
    try {
      const created = await createComment(workspaceId, taskId, checked.data);
      replace([...(comments ?? []), created]);
      setDraft('');
      setImages([]);
    } catch (error) {
      const message = errorText(error, 'Không gửi được bình luận.');
      const field = serverErrorField(message, DRAFT_SERVER_ERRORS);
      setDraftErrors({ [field]: message });
    } finally {
      writeInProgress.current = false;
      setSending(false);
    }
  }

  async function saveEdit(comment: Comment) {
    if (writeInProgress.current) return;
    const checked = fieldErrors(editCommentSchema, { body: editText });
    if (!checked.success) {
      setEditError(checked.errors.body ?? checked.errors.form);
      focusField(checked.firstField, EDIT_FIELDS);
      return;
    }
    if (checked.data.body === comment.body) {
      setEditingId(null);
      return;
    }
    writeInProgress.current = true;
    setSavingEdit(true);
    setEditError(undefined);
    try {
      const updated = await updateComment(workspaceId, comment.id, checked.data.body);
      setComments((current) => current?.map((item) => (item.id === comment.id ? updated : item)) ?? null);
      setEditingId(null);
    } catch (error) {
      setEditError(errorText(error, 'Không sửa được bình luận.'));
    } finally {
      writeInProgress.current = false;
      setSavingEdit(false);
    }
  }

  async function confirmRemove() {
    if (!removing) return;
    setRemoveBusy(true);
    try {
      await deleteComment(workspaceId, removing.id);
      replace((comments ?? []).filter((item) => item.id !== removing.id));
      toast.success('Đã xoá bình luận.');
      setRemoving(null);
    } catch (error) {
      toast.error(errorText(error, 'Không xoá được bình luận.'));
    } finally {
      setRemoveBusy(false);
    }
  }

  return (
    <section data-test="comments" aria-label="Bình luận" className="mt-6">
      <h3 className="mb-3 flex items-baseline gap-2 text-lg leading-6 font-semibold">
        Bình luận
        <span data-test="comments-count" className="text-sm font-normal text-muted-foreground tabular-nums">{comments?.length ?? 0}</span>
      </h3>
      {loadError && <ErrorText testId="comments-load-error">{loadError}</ErrorText>}
      {comments === null && !loadError && <p data-test="comments-loading" className="text-sm text-muted-foreground">Đang tải bình luận…</p>}
      <ul className="flex flex-col gap-4">
        {(comments ?? []).map((comment) => {
          const editing = editingId === comment.id;
          return (
            <li data-test="comments-row" data-id={comment.id} key={comment.id} className="flex gap-3">
              <Avatar user={comment.author} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <b className="text-sm leading-5 font-semibold">{comment.author.displayName}</b>
                  <span className="text-xs leading-4 text-muted-foreground">
                    {relativeTime(comment.createdAt)}
                    {comment.edited ? ' (đã sửa)' : ''}
                  </span>
                  {!editing && (comment.isMine || comment.canDelete) && (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button data-test="comments-menu" variant="ghost" size="sm" className="ml-auto" aria-label={`Tuỳ chọn bình luận của ${comment.author.displayName}`}>
                          <Ellipsis />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end">
                        {comment.isMine && (
                          <DropdownMenuItem
                            data-test="comments-edit"
                            onSelect={() => {
                              setEditingId(comment.id);
                              setEditText(comment.body);
                              setEditError(undefined);
                            }}
                          >
                            <Pencil />
                            Sửa
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem data-test="comments-delete" className="text-destructive" onSelect={() => setRemoving(comment)}>
                          <Trash2 />
                          Xoá
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  )}
                </div>
                {editing ? (
                  <div className="mt-1 flex flex-col gap-2">
                    <Textarea
                      data-test="comments-edit-input"
                      data-escape-cancels=""
                      value={editText}
                      aria-label="Sửa bình luận"
                      placeholder="Viết bình luận"
                      aria-invalid={editError ? true : undefined}
                      aria-describedby={editError ? editErrorId : undefined}
                      onChange={(event) => {
                        setEditText(event.target.value);
                        setEditError(undefined);
                      }}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape' && !savingEdit) {
                          event.stopPropagation();
                          setEditingId(null);
                          setEditError(undefined);
                        }
                      }}
                    />
                    {editError && <ErrorText id={editErrorId} testId="comments-edit-error" variant="field">{editError}</ErrorText>}
                    <div className="flex gap-2">
                      <Button data-test="comments-edit-save" size="sm" busy={savingEdit} busyLabel="Đang lưu…" disabled={sending} onClick={() => saveEdit(comment)}>
                        Lưu
                      </Button>
                      <Button data-test="comments-edit-cancel" size="sm" variant="ghost" disabled={savingEdit} onClick={() => setEditingId(null)}>
                        Huỷ
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    {comment.body && <p data-test="comments-body" className="mt-1 text-sm leading-5 whitespace-pre-wrap wrap-anywhere">{comment.body}</p>}
                    {comment.attachments.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-2" aria-label="Ảnh đính kèm">
                        {comment.attachments.map((file, index) => (
                          <li key={file.id}>
                            <button
                              type="button"
                              data-test="comments-view-image"
                              data-id={file.id}
                              aria-label={`Xem ảnh ${file.originalName}`}
                              onClick={() => setViewer({ comment, index })}
                              className="block size-20 overflow-hidden rounded-lg border border-border outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
                            >
                              <img src={file.url} alt={file.originalName} loading="lazy" className="size-full object-cover transition-transform hover:scale-105" />
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <div className="mt-4 flex gap-3">
        <Avatar user={user} size="sm" />
        <div className="min-w-0 flex-1">
          <Textarea
            data-test="comments-input"
            value={draft}
            placeholder="Viết bình luận"
            aria-label="Viết bình luận"
            aria-invalid={draftErrors.body ? true : undefined}
            aria-describedby={draftErrors.body ? draftErrorId : undefined}
            onChange={(event) => {
              setDraft(event.target.value);
              setDraftErrors((errors) => ({ ...errors, body: undefined }));
            }}
          />
          {draftErrors.body && <ErrorText id={draftErrorId} testId="comments-error" variant="field">{draftErrors.body}</ErrorText>}
          <div className="mt-2">
            <ImageUpload
              testPrefix="comment-image"
              purpose="comment"
              workspaceId={workspaceId}
              value={images}
              onChange={setImages}
              onBusyChange={setUploading}
              fieldError={draftErrors.fileIds}
              onFieldChange={() => setDraftErrors((errors) => ({ ...errors, fileIds: undefined }))}
              disabled={sending}
              pasteAnywhere
            />
          </div>
          {draftErrors.form && <ErrorText testId="comments-submit-error" variant="field">{draftErrors.form}</ErrorText>}
          <div className="mt-2 flex justify-end">
            <Button data-test="comments-submit" size="sm" busy={sending} busyLabel="Đang gửi…" disabled={uploading || savingEdit} onClick={send}>
              Gửi
            </Button>
          </div>
        </div>
      </div>
      <ImageLightbox
        images={(viewer?.comment.attachments ?? []).map((file) => ({ url: file.url, name: file.originalName }))}
        index={viewer?.index ?? null}
        onIndexChange={(index) => setViewer(index === null || !viewer ? null : { ...viewer, index })}
      />
      <ConfirmDialog
        open={removing !== null}
        title="Xoá bình luận?"
        message="Bình luận sẽ bị xoá khỏi việc này."
        confirmLabel="Xoá bình luận"
        busy={removeBusy}
        onConfirm={confirmRemove}
        onCancel={() => setRemoving(null)}
      />
    </section>
  );
}
