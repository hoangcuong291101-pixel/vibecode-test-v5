import { useCallback, useEffect, useState } from 'react';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import { toast } from 'sonner';
import { BriefcaseBusiness, Download, Lock, MapPin, MoreHorizontal, Plus, Search } from 'lucide-react';
import { hrApi, type JobListItem, type KanbanCard, type Stage } from '../../../core/api/hr';
import { Button } from '../../../core/components/ui/button';
import { Card } from '../../../core/components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../../../core/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '../../../core/components/ui/popover';
import { InitialsAvatar, TintChip } from '../../../core/components/TintChip';
import { AddCandidateSheet, EmailComposeSheet, RejectDialog, ScheduleInterviewSheet } from '../components/HrSheets';
import { navigate } from '../../../core/router';
import { isRecruiterOrAdmin, type Role } from '../../../core/hr-roles';
import { formatVnDate, SOURCE_LABELS } from '../hr-format';
import { cn } from '../../../core/lib/utils';

type BoardColumn = { stage: Stage; count: number; items: KanbanCard[]; hasMore: boolean };

export function PipelineScreen({
  workspaceId,
  role,
  initialJobId,
  initialView = 'board',
}: {
  workspaceId: number;
  role: Role;
  initialJobId?: number;
  initialView?: 'board' | 'list';
}) {
  const [view, setView] = useState<'board' | 'list'>(initialView);
  const [columns, setColumns] = useState<BoardColumn[]>([]);
  const [rejectedCount, setRejectedCount] = useState(0);
  const [listItems, setListItems] = useState<Record<string, unknown>[]>([]);
  const [jobs, setJobs] = useState<JobListItem[]>([]);
  const [jobId, setJobId] = useState<string>(initialJobId ? String(initialJobId) : '');
  const [q, setQ] = useState('');
  const [showRejected, setShowRejected] = useState(false);
  const [addOpen, setAddOpen] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<KanbanCard | null>(null);
  const [hireTarget, setHireTarget] = useState<{ card: KanbanCard; index: number } | null>(null);
  const [scheduleTarget, setScheduleTarget] = useState<KanbanCard | null>(null);
  const [emailTarget, setEmailTarget] = useState<{ card: KanbanCard; tpl?: string } | null>(null);

  const load = useCallback(async () => {
    const [jRes, bRes, lRes] = await Promise.all([
      hrApi.listJobs(workspaceId),
      hrApi.getBoard(workspaceId, {
        jobId: jobId ? Number(jobId) : undefined,
        q: q || undefined,
        status: showRejected ? 'rejected' : 'active',
      }),
      view === 'list'
        ? hrApi.listApplications(workspaceId, {
            jobId: jobId ? Number(jobId) : undefined,
            q: q || undefined,
            status: showRejected ? 'rejected' : 'active',
          })
        : Promise.resolve({ items: [] }),
    ]);
    setJobs(jRes.items);
    setColumns(bRes.columns);
    setRejectedCount(bRes.rejectedCount);
    setListItems(lRes.items);
  }, [workspaceId, jobId, q, showRejected, view]);

  useEffect(() => {
    load();
  }, [load]);

  async function performMove(card: KanbanCard, toStage: string, index: number) {
    // Optimistic update
    setColumns((prev) => {
      const next = prev.map((c) => ({ ...c, items: [...c.items] }));
      const srcCol = next.find((c) => c.stage.key === card.stageKey);
      const dstCol = next.find((c) => c.stage.key === toStage);
      if (srcCol && dstCol) {
        const idx = srcCol.items.findIndex((i) => i.id === card.id);
        if (idx >= 0) {
          const [removed] = srcCol.items.splice(idx, 1);
          removed.stageKey = toStage;
          dstCol.items.splice(Math.min(index, dstCol.items.length), 0, removed);
          srcCol.count = srcCol.items.length;
          dstCol.count = dstCol.items.length;
        }
      }
      return next;
    });

    try {
      await hrApi.moveApplication(workspaceId, card.id, toStage, index);
      const stageLabel = columns.find((c) => c.stage.key === toStage)?.stage.label ?? toStage;
      toast.success(`Đã chuyển ${card.candidateName} sang ${stageLabel}.`, {
        action:
          toStage === 'interview'
            ? { label: 'Lên lịch ngay', onClick: () => setScheduleTarget(card) }
            : toStage === 'offer'
              ? { label: 'Soạn email đề nghị', onClick: () => setEmailTarget({ card, tpl: 'Đề nghị nhận việc' }) }
              : undefined,
      });
      load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Không chuyển vòng được.');
      load();
    }
  }

  function onDragEnd(result: DropResult) {
    if (!result.destination) return;
    const { source, destination, draggableId } = result;
    if (source.droppableId === destination.droppableId && source.index === destination.index) return;
    const card = columns.flatMap((c) => c.items).find((i) => String(i.id) === draggableId);
    if (!card || !card.canMove) return;

    const dstStage = columns.find((c) => c.stage.key === destination.droppableId)?.stage;
    if (dstStage?.kind === 'won' && card.stageKey !== dstStage.key) {
      setHireTarget({ card, index: destination.index });
      return;
    }
    performMove(card, destination.droppableId, destination.index);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 data-test="pipeline-title" className="text-[28px] font-semibold">Theo dõi ứng viên</h1>
          <p className="mt-1 text-sm text-muted-foreground">Kéo thẻ để chuyển ứng viên sang vòng tiếp theo.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-[var(--radius-ui)] border border-border bg-surface p-0.5">
            <button data-test="pipeline-bang"
              type="button"
              onClick={() => setView('board')}
              className={cn('rounded-[6px] px-3 py-1 text-sm', view === 'board' && 'bg-[var(--primary-bg)] font-medium text-on-primary')}
            >
              Bảng
            </button>
            <button data-test="pipeline-danh-sach"
              type="button"
              onClick={() => setView('list')}
              className={cn('rounded-[6px] px-3 py-1 text-sm', view === 'list' && 'bg-[var(--primary-bg)] font-medium text-on-primary')}
            >
              Danh sách
            </button>
          </div>
          {isRecruiterOrAdmin(role) && view === 'list' && (
            <Button data-test="pipeline-xuat-csv"
              variant="outline"
              onClick={() => window.open(`/api/exports/candidates.csv${jobId ? `?jobId=${jobId}` : ''}`, '_blank')}
            >
              <Download className="size-4" aria-hidden="true" />
              <span>Xuất CSV</span>
            </Button>
          )}
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        <select aria-label="Lọc theo tin tuyển dụng" data-test="pipeline-tat-ca-tin-dang"
          value={jobId}
          onChange={(e) => setJobId(e.target.value)}
          className="h-9 rounded-[var(--radius-ui)] border border-border bg-surface px-3 text-sm"
        >
          <option value="">Tất cả tin đang tuyển</option>
          {jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </select>
        <div className="relative">
          <input data-test="pipeline-tim-ten-email"
            type="search"
            placeholder="Tìm tên, email..."
            value={q}
            onChange={(e) => setQ(e.target.value)}
            className="h-9 rounded-[var(--radius-ui)] border border-border bg-surface pr-8 pl-3 text-sm"
          />
          <Search className="pointer-events-none absolute top-1/2 right-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        </div>
        <button data-test="pipeline-da-loai"
          type="button"
          onClick={() => setShowRejected((v) => !v)}
          className={cn(
            'h-9 rounded-[var(--radius-ui)] border px-3 text-sm transition-colors',
            showRejected ? 'border-[var(--color-danger)] bg-[var(--tint-red-bg)] text-[var(--tint-red-ink)] font-medium' : 'border-border bg-surface hover:bg-hover',
          )}
        >
          Đã loại ({rejectedCount})
        </button>
      </div>

      {view === 'board' ? (
        <DragDropContext onDragEnd={onDragEnd}>
          <div data-test="kanban-board" className="grid grid-cols-1 gap-6 overflow-x-auto pb-4 md:grid-cols-5">
            {columns.map((col) => (
              <div key={col.stage.key} className="min-w-[240px]">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-lg font-semibold">{col.stage.label}</h2>
                  <span className="text-sm text-muted-foreground tabular-nums">{col.count}</span>
                </div>
                <Droppable droppableId={col.stage.key}>
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={cn(
                        'min-h-[240px] space-y-4 rounded-[var(--radius-card)] p-1 transition-colors',
                        snapshot.isDraggingOver && 'bg-hover',
                      )}
                    >
                      {col.items.length === 0 ? (
                        <p className="rounded-[var(--radius-ui)] border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
                          Chưa có ứng viên ở vòng này. Kéo thẻ vào đây.
                        </p>
                      ) : (
                        col.items.map((card, index) => (
                          <Draggable key={card.id} draggableId={String(card.id)} index={index} isDragDisabled={!card.canMove}>
                            {(dragProvided) => (
                              // eslint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- card holds its own buttons, so it cannot be role=button; drag handle gives it keyboard focus
                              <div
                                ref={dragProvided.innerRef}
                                {...dragProvided.draggableProps}
                                {...dragProvided.dragHandleProps}
                                data-test={`kanban-card-${card.id}`}
                                onClick={(event) => { if (!(event.target as Element).closest('[data-card-actions], [role="dialog"]')) navigate(`/candidates/${card.candidateId}`, { app: card.id }); }} role="group" onKeyDown={(e) => { if (e.target !== e.currentTarget) return; if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/candidates/${card.candidateId}`, { app: card.id }); } }}
                                className={cn(
                                  'cursor-pointer rounded-[var(--radius-ui)] border bg-surface p-4 shadow-sm',
                                  card.status === 'rejected' ? 'border-dashed border-border opacity-75' : 'border-border',
                                )}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="min-w-0">
                                    <p className="truncate text-base font-medium">{card.candidateName}</p>
                                    {card.email && <p className="truncate text-xs text-muted-foreground underline">{card.email}</p>}
                                  </div>
                                  <div className="flex items-center gap-1" data-card-actions>
                                    {!card.canMove && card.status === 'active' && (
                                      <Lock className="size-3.5 text-muted-foreground" aria-hidden="true" />
                                    )}
                                    {isRecruiterOrAdmin(role) && (
                                      <Popover>
                                        <PopoverTrigger asChild>
                                          <button data-test="pipeline-thao-tac"
                                            type="button"
                                            aria-label={`Thao tác: ${card.candidateName}`}
                                            className="rounded p-1 hover:bg-hover"
                                          >
                                            <MoreHorizontal className="size-4" aria-hidden="true" />
                                          </button>
                                        </PopoverTrigger>
                                        <PopoverContent align="end" className="w-48 p-1">
                                          <button data-test="pipeline-mo-ho-so"
                                            type="button"
                                            onClick={() => navigate(`/candidates/${card.candidateId}`, { app: card.id })}
                                            className="block w-full rounded px-2.5 py-1.5 text-left text-sm hover:bg-hover"
                                          >
                                            Mở hồ sơ
                                          </button>
                                          {card.status === 'active' ? (
                                            <>
                                              {columns
                                                .filter((c) => c.stage.key !== card.stageKey)
                                                .map((c) => (
                                                  <button data-test="pipeline-chuyen-sang"
                                                    key={c.stage.key}
                                                    type="button"
                                                    onClick={() =>
                                                      c.stage.kind === 'won'
                                                        ? setHireTarget({ card, index: 0 })
                                                        : performMove(card, c.stage.key, 0)
                                                    }
                                                    className="block w-full rounded px-2.5 py-1.5 text-left text-sm hover:bg-hover"
                                                  >
                                                    Chuyển sang {c.stage.label}
                                                  </button>
                                                ))}
                                              <button data-test="pipeline-len-lich-phong-van"
                                                type="button"
                                                onClick={() => setScheduleTarget(card)}
                                                className="block w-full rounded px-2.5 py-1.5 text-left text-sm hover:bg-hover"
                                              >
                                                Lên lịch phỏng vấn
                                              </button>
                                              <button data-test="pipeline-soan-email"
                                                type="button"
                                                onClick={() => setEmailTarget({ card })}
                                                className="block w-full rounded px-2.5 py-1.5 text-left text-sm hover:bg-hover"
                                              >
                                                Soạn email
                                              </button>
                                              <button data-test="pipeline-loai-ung-vien"
                                                type="button"
                                                onClick={() => setRejectTarget(card)}
                                                className="block w-full rounded px-2.5 py-1.5 text-left text-sm text-destructive hover:bg-hover"
                                              >
                                                Loại ứng viên
                                              </button>
                                            </>
                                          ) : (
                                            <button data-test="pipeline-khoi-phuc"
                                              type="button"
                                              onClick={async () => {
                                                await hrApi.restoreApplication(workspaceId, card.id);
                                                toast.success(`Đã khôi phục ${card.candidateName}.`);
                                                load();
                                              }}
                                              className="block w-full rounded px-2.5 py-1.5 text-left text-sm hover:bg-hover"
                                            >
                                              Khôi phục
                                            </button>
                                          )}
                                        </PopoverContent>
                                      </Popover>
                                    )}
                                  </div>
                                </div>

                                <div className="mt-3 flex flex-col items-start gap-1.5">
                                  {card.location && (
                                    <TintChip color="red" icon={<MapPin className="size-3.5" aria-hidden="true" />}>
                                      {card.location}
                                    </TintChip>
                                  )}
                                  <TintChip color="yellow" icon={<BriefcaseBusiness className="size-3.5" aria-hidden="true" />}>
                                    {card.jobTitle}
                                  </TintChip>
                                  <TintChip color={card.department.color}>{card.department.name}</TintChip>
                                </div>

                                <div className="mt-3 flex items-center justify-between text-xs text-muted-foreground">
                                  <span>Nộp {formatVnDate(card.appliedAt).slice(0, 5)}</span>
                                  {card.isNew && <TintChip color="blue">Mới</TintChip>}
                                </div>
                              </div>
                            )}
                          </Draggable>
                        ))
                      )}
                      {provided.placeholder}
                    </div>
                  )}
                </Droppable>
              </div>
            ))}
          </div>
        </DragDropContext>
      ) : (
        <Card className="divide-y divide-border overflow-hidden">
          {listItems.length === 0 ? (
            <p className="p-8 text-center text-sm text-muted-foreground">Không có ứng viên nào phù hợp bộ lọc.</p>
          ) : (
            listItems.map((item) => (
              <div
                key={String(item.id)}
                data-test={`pipeline-list-item-${item.id}`}
                onClick={() => navigate(`/candidates/${item.candidateId}`, { app: Number(item.id) })} role="button" tabIndex={0} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); navigate(`/candidates/${item.candidateId}`, { app: Number(item.id) }); } }}
                className="flex cursor-pointer flex-wrap items-center justify-between gap-4 px-5 py-3.5 hover:bg-hover"
              >
                <div className="flex items-center gap-3">
                  <InitialsAvatar name={String(item.candidateName)} size="sm" />
                  <div>
                    <p className="font-medium">{String(item.candidateName)}</p>
                    <p className="text-xs text-muted-foreground">{String(item.email ?? '')}</p>
                  </div>
                </div>
                <span className="text-sm">{String(item.jobTitle)}</span>
                <TintChip color="blue">{String(item.stageLabel)}</TintChip>
                <span className="text-xs text-muted-foreground">{SOURCE_LABELS[String(item.source)] ?? String(item.source)}</span>
                <span className="text-xs text-muted-foreground">{formatVnDate(String(item.appliedAt))}</span>
              </div>
            ))
          )}
        </Card>
      )}

      {isRecruiterOrAdmin(role) && (
        <Button
          data-test="pipeline-add-candidate"
          onClick={() => setAddOpen(true)}
          className="fixed right-8 bottom-8 z-30 h-12 rounded-[var(--radius-ui)] px-5 shadow-md"
        >
          <Plus className="size-4" aria-hidden="true" />
          <span>Thêm ứng viên</span>
        </Button>
      )}

      <AddCandidateSheet
        workspaceId={workspaceId}
        open={addOpen}
        onOpenChange={setAddOpen}
        defaultJobId={jobId ? Number(jobId) : undefined}
        onSaved={load}
      />

      {rejectTarget && (
        <RejectDialog
          open={Boolean(rejectTarget)}
          onOpenChange={(o) => !o && setRejectTarget(null)}
          candidateName={rejectTarget.candidateName}
          onConfirm={async (reason, openEmailAfter) => {
            await hrApi.rejectApplication(workspaceId, rejectTarget.id, reason);
            toast.success(`Đã loại ${rejectTarget.candidateName}.`, {
              action: {
                label: 'Hoàn tác',
                onClick: async () => {
                  await hrApi.restoreApplication(workspaceId, rejectTarget.id);
                  load();
                },
              },
            });
            if (openEmailAfter) {
              setEmailTarget({ card: rejectTarget, tpl: 'Từ chối sau sàng lọc' });
            }
            load();
          }}
        />
      )}

      <Dialog open={Boolean(hireTarget)} onOpenChange={(o) => !o && setHireTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Đánh dấu {hireTarget?.card.candidateName} đã nhận việc?</DialogTitle>
            <DialogDescription>Ứng viên sẽ được chuyển sang cột Nhận việc.</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button data-test="pipeline-huy" variant="outline" onClick={() => setHireTarget(null)}>
              Huỷ
            </Button>
            <Button data-test="pipeline-danh-dau-nhan-viec"
              onClick={async () => {
                if (!hireTarget) return;
                await performMove(hireTarget.card, 'hired', hireTarget.index);
                setHireTarget(null);
              }}
            >
              Đánh dấu nhận việc
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {scheduleTarget && (
        <ScheduleInterviewSheet
          workspaceId={workspaceId}
          applicationId={scheduleTarget.id}
          candidateName={scheduleTarget.candidateName}
          open={Boolean(scheduleTarget)}
          onOpenChange={(o) => !o && setScheduleTarget(null)}
          onSaved={(openEmail) => {
            if (openEmail) setEmailTarget({ card: scheduleTarget, tpl: 'Mời phỏng vấn' });
            load();
          }}
        />
      )}

      {emailTarget && (
        <EmailComposeSheet
          workspaceId={workspaceId}
          candidateId={emailTarget.card.candidateId}
          candidateEmail={emailTarget.card.email}
          vars={{
            ten_ung_vien: emailTarget.card.candidateName,
            vi_tri: emailTarget.card.jobTitle,
          }}
          open={Boolean(emailTarget)}
          onOpenChange={(o) => !o && setEmailTarget(null)}
          defaultTemplateName={emailTarget.tpl}
        />
      )}
    </div>
  );
}
