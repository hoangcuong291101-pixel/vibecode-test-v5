import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Pencil, Trash2 } from 'lucide-react';
import { ApiError } from '../../../core/api/client';
import type { Member, Role } from '../../../core/api/types';
import Avatar from '../../../core/components/Avatar';
import ConfirmDialog from '../../../core/components/ConfirmDialog';
import ErrorText from '../../../core/components/ErrorText';
import { Button } from '../../../core/components/ui/button';
import { formatVietnamDate, formatVietnamDateTime } from '../../../core/helpers/dates';
import { navigate } from '../../../core/router';
import { listContactNotes, type ContactNoteDto } from '../../contacts/index';
import {
  createDealComment,
  deleteDeal,
  deleteDealComment,
  getDeal,
  listDealComments,
  listStages,
  moveDeal,
  type DealCommentDto,
  type DealDto,
  type StageDto,
} from '../deals.api';
import { canEditComment, canEditDeal, formatVnd } from '../deals-ui';
import DealSheet from '../components/DealSheet';

type DealDetailScreenProps = {
  workspaceId: number;
  dealId: number;
  currentUserId: number;
  role: Role;
  members: Member[];
};

export default function DealDetailScreen({ workspaceId, dealId, currentUserId, role, members }: DealDetailScreenProps) {
  const [deal, setDeal] = useState<DealDto | null>(null);
  const [stages, setStages] = useState<StageDto[]>([]);
  const [comments, setComments] = useState<DealCommentDto[]>([]);
  const [contactNotes, setContactNotes] = useState<ContactNoteDto[]>([]);
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [d, st, cmts] = await Promise.all([
      getDeal(workspaceId, dealId),
      listStages(workspaceId),
      listDealComments(workspaceId, dealId),
    ]);
    setDeal(d);
    setStages(st);
    setComments(cmts);
    const notes = await listContactNotes(workspaceId, d.contactId);
    setContactNotes(notes);
  }, [workspaceId, dealId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleStageChange(nextStageId: number) {
    if (!deal || nextStageId === deal.stageId) return;
    const moved = await moveDeal(workspaceId, deal.id, nextStageId, 0);
    setDeal(moved);
  }

  async function handleAddComment() {
    if (!commentText.trim()) {
      setCommentError('Nội dung bình luận không được để trống.');
      return;
    }
    setCommentError('');
    setBusy(true);
    try {
      const created = await createDealComment(workspaceId, dealId, commentText.trim());
      setComments((prev) => [...prev, created]);
      setCommentText('');
    } catch (err) {
      setCommentError(err instanceof ApiError ? err.message : 'Không thể gửi bình luận.');
    } finally {
      setBusy(false);
    }
  }

  async function handleDeleteComment(commentId: number) {
    await deleteDealComment(workspaceId, dealId, commentId);
    setComments((prev) => prev.filter((c) => c.id !== commentId));
  }

  async function handleDeleteDeal() {
    setBusy(true);
    try {
      await deleteDeal(workspaceId, dealId);
      setDeleteOpen(false);
      navigate('/deals');
    } finally {
      setBusy(false);
    }
  }

  if (!deal) {
    return <div className="py-12 text-center text-sm text-muted-foreground">Đang tải chi tiết cơ hội…</div>;
  }

  const editable = canEditDeal(role, currentUserId, deal.ownerId);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button variant="ghost" size="sm" data-test="deal-back" onClick={() => navigate('/deals')}>
          <ArrowLeft className="size-4" />
          Bảng cơ hội
        </Button>
        {editable ? (
          <div className="flex gap-2">
            <Button variant="outline" size="sm" data-test="deal-edit" onClick={() => setEditOpen(true)}>
              <Pencil className="size-4" />
              Sửa
            </Button>
            <Button variant="destructive" size="sm" data-test="deal-delete" onClick={() => setDeleteOpen(true)}>
              <Trash2 className="size-4" />
              Xoá
            </Button>
          </div>
        ) : null}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="space-y-4 lg:col-span-2">
          <div className="rounded-card border border-border bg-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h1 className="text-xl font-semibold text-foreground">{deal.title}</h1>
                <button
                  type="button"
                  data-test="deal-contact-link"
                  onClick={() => navigate(`/contacts/${deal.contactId}`)}
                  className="mt-1 text-sm text-primary hover:underline"
                >
                  {deal.contactName}
                  {deal.contactCompany ? ` — ${deal.contactCompany}` : ''}
                </button>
              </div>
              <div className="text-right">
                <div className="text-xl font-bold text-primary tabular-nums">{formatVnd(deal.value)}</div>
                {deal.expectedCloseDate ? (
                  <div className="text-xs text-muted-foreground">Dự kiến chốt: {formatVietnamDate(deal.expectedCloseDate)}</div>
                ) : null}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3 border-t border-border pt-4">
              <label htmlFor="deal-detail-stage" className="text-sm font-medium">
                Giai đoạn:
              </label>
              <select
                id="deal-detail-stage"
                data-test="deal-detail-stage"
                disabled={!editable}
                value={deal.stageId}
                onChange={(e) => void handleStageChange(Number(e.target.value))}
                className="h-9 rounded-ui border border-border bg-field px-3 text-sm disabled:opacity-60"
              >
                {stages.map((st) => (
                  <option key={st.id} value={st.id}>
                    {st.name}
                  </option>
                ))}
              </select>
              <div className="ml-auto flex items-center gap-2 text-sm">
                <Avatar user={{ id: deal.ownerId, displayName: deal.ownerName, avatarUrl: deal.ownerAvatarUrl }} size="sm" />
                <span>{deal.ownerName}</span>
              </div>
            </div>
            {deal.note ? <p className="mt-4 whitespace-pre-wrap text-sm text-muted-foreground">{deal.note}</p> : null}
          </div>

          <div className="rounded-card border border-border bg-card p-5">
            <h2 className="mb-3 text-base font-semibold">Bình luận cơ hội ({comments.length})</h2>
            <div className="space-y-3">
              {comments.map((cmt) => (
                <div key={cmt.id} className="rounded-ui border border-border bg-page/50 p-3">
                  <div className="mb-1 flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-foreground">{cmt.authorName}</span>
                      <span>•</span>
                      <span>{formatVietnamDateTime(cmt.createdAt)}</span>
                    </div>
                    {canEditComment(role, currentUserId, cmt.authorId) ? (
                      <button
                        type="button"
                        data-test={`deal-comment-delete-${cmt.id}`}
                        onClick={() => void handleDeleteComment(cmt.id)}
                        className="text-danger hover:underline"
                      >
                        Xoá
                      </button>
                    ) : null}
                  </div>
                  <p className="whitespace-pre-wrap text-sm text-foreground">{cmt.content}</p>
                </div>
              ))}
            </div>
            <div className="mt-4 space-y-2">
              <textarea
                data-test="deal-comment-input"
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                rows={2}
                placeholder="Thêm bình luận hoặc cập nhật tiến độ..."
                className="w-full rounded-ui border border-border bg-field px-3 py-2 text-sm outline-none focus:border-focus"
              />
              {commentError ? <ErrorText variant="field">{commentError}</ErrorText> : null}
              <div className="flex justify-end">
                <Button type="button" size="sm" data-test="deal-comment-submit" onClick={handleAddComment} disabled={busy}>
                  Gửi bình luận
                </Button>
              </div>
            </div>
          </div>
        </section>

        <aside className="space-y-4">
          <div className="rounded-card border border-border bg-card p-4">
            <h2 className="mb-3 text-base font-semibold">Ghi chú chăm sóc khách</h2>
            {contactNotes.length === 0 ? (
              <p className="text-sm text-muted-foreground">Chưa có ghi chú chăm sóc.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {contactNotes.slice(0, 5).map((n) => (
                  <li key={n.id} className="rounded-ui border border-border p-2.5">
                    <div className="text-xs text-muted-foreground">{formatVietnamDateTime(n.notedAt)}</div>
                    <p className="mt-1 text-foreground">{n.content}</p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>

      {editOpen ? (
        <DealSheet
          key={deal.id}
          open={editOpen}
          onOpenChange={setEditOpen}
          workspaceId={workspaceId}
          role={role}
          currentUserId={currentUserId}
          members={members}
          stages={stages}
          deal={deal}
          onSaved={(updated) => setDeal(updated)}
        />
      ) : null}

      <ConfirmDialog
        open={deleteOpen}
        title="Xoá cơ hội?"
        message={`Cơ hội "${deal.title}" và toàn bộ bình luận sẽ bị xoá vĩnh viễn.`}
        busy={busy}
        onConfirm={() => void handleDeleteDeal()}
        onCancel={() => setDeleteOpen(false)}
      />
    </div>
  );
}
