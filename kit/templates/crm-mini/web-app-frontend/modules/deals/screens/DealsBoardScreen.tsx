import { useCallback, useEffect, useState } from 'react';
import { DragDropContext, Draggable, Droppable, type DropResult } from '@hello-pangea/dnd';
import { Plus, Search } from 'lucide-react';
import { toast } from 'sonner';
import { ApiError } from '../../../core/api/client';
import type { Member, Role } from '../../../core/api/types';
import Avatar from '../../../core/components/Avatar';
import PageHeader from '../../../core/components/PageHeader';
import { Button } from '../../../core/components/ui/button';
import { Input } from '../../../core/components/ui/input';
import { formatVietnamDate } from '../../../core/helpers/dates';
import { navigate } from '../../../core/router';
import { getDealsBoard, moveDeal, type BoardColumnDto } from '../deals.api';
import { canEditDeal, formatVnd, moveDealOptimistic } from '../deals-ui';
import DealSheet from '../components/DealSheet';

type DealsBoardScreenProps = {
  workspaceId: number;
  currentUserId: number;
  role: Role;
  members: Member[];
};

export default function DealsBoardScreen({ workspaceId, currentUserId, role, members }: DealsBoardScreenProps) {
  const [columns, setColumns] = useState<BoardColumnDto[]>([]);
  const [q, setQ] = useState('');
  const [ownerFilter, setOwnerFilter] = useState<number | ''>('');
  const [mineOnly, setMineOnly] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  const effectiveOwnerId = mineOnly ? currentUserId : ownerFilter === '' ? undefined : ownerFilter;

  const load = useCallback(async () => {
    const cols = await getDealsBoard(workspaceId, {
      q: q.trim() || undefined,
      ownerId: effectiveOwnerId,
    });
    setColumns(cols);
  }, [workspaceId, q, effectiveOwnerId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleDragEnd(result: DropResult) {
    const { destination, source, draggableId } = result;
    if (!destination) return;
    const targetStageId = Number(destination.droppableId);
    const sourceStageId = Number(source.droppableId);
    if (targetStageId === sourceStageId && destination.index === source.index) return;

    const dealId = Number(draggableId);
    const snapshot = columns;
    setColumns((prev) => moveDealOptimistic(prev, dealId, targetStageId, destination.index));

    try {
      await moveDeal(workspaceId, dealId, targetStageId, destination.index);
      void load();
    } catch (err) {
      setColumns(snapshot);
      toast.error(err instanceof ApiError ? err.message : 'Không thể chuyển giai đoạn cơ hội.');
    }
  }

  return (
    <div className="w-full min-w-0 space-y-4">
      <PageHeader
        title="Cơ hội bán hàng"
        actions={
          <Button data-test="deals-add" onClick={() => setSheetOpen(true)}>
            <Plus className="size-4" />
            Thêm cơ hội
          </Button>
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-card border border-border bg-card p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            data-test="deals-search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Tìm cơ hội hoặc tên khách..."
            className="pl-9"
          />
        </div>
        <Button
          type="button"
          size="sm"
          data-test="deals-filter-mine"
          variant={mineOnly ? 'default' : 'outline'}
          onClick={() => setMineOnly((v) => !v)}
        >
          Của tôi
        </Button>
        <select
          aria-label="Lọc người phụ trách"
          data-test="deals-filter-owner"
          value={ownerFilter}
          disabled={mineOnly}
          onChange={(e) => setOwnerFilter(e.target.value ? Number(e.target.value) : '')}
          className="h-9 rounded-ui border border-border bg-field px-3 text-sm disabled:opacity-50"
        >
          <option value="">Mọi phụ trách</option>
          {members.map((m) => (
            <option key={m.userId} value={m.userId}>
              {m.displayName}
            </option>
          ))}
        </select>
      </div>

      <DragDropContext onDragEnd={(r) => void handleDragEnd(r)}>
        <div className="flex flex-col gap-4 pb-4 md:flex-row md:overflow-x-auto">
          {columns.map((col) => (
            <section
              key={col.id}
              data-test={`kanban-col-${col.id}`}
              className="flex w-full flex-col bg-panel/60 p-2 md:w-72 md:shrink-0"
            >
              <header className="mb-3 flex items-baseline justify-between gap-2 px-1">
                <div className="flex items-center gap-2">
                  <h2
                    className={`text-sm font-semibold ${
                      col.kind === 'won' ? 'text-success' : col.kind === 'lost' ? 'text-muted-foreground' : 'text-foreground'
                    }`}
                  >
                    {col.name}
                  </h2>
                  <span className="rounded-full bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground">
                    {col.count}
                  </span>
                </div>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">{formatVnd(col.totalValue)}</span>
              </header>

              <Droppable droppableId={String(col.id)}>
                {(provided, snapshot) => (
                  <div
                    ref={provided.innerRef}
                    {...provided.droppableProps}
                    className={`min-h-[120px] flex-1 space-y-2 rounded-ui transition ${
                      snapshot.isDraggingOver ? 'bg-primary/5 ring-1 ring-primary/30' : ''
                    }`}
                  >
                    {col.deals.map((deal, idx) => {
                      const canDrag = canEditDeal(role, currentUserId, deal.ownerId);
                      return (
                        <Draggable
                          key={deal.id}
                          draggableId={String(deal.id)}
                          index={idx}
                          isDragDisabled={!canDrag}
                        >
                          {(dragProvided) => (
                            <div
                              ref={dragProvided.innerRef}
                              {...dragProvided.draggableProps}
                              {...dragProvided.dragHandleProps}
                              role="button"
                              tabIndex={0}
                              data-test={`deal-card-${deal.id}`}
                              onClick={() => navigate(`/deals/${deal.id}`)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter' || e.key === ' ') {
                                  e.preventDefault();
                                  navigate(`/deals/${deal.id}`);
                                }
                              }}
                              className="cursor-pointer rounded-ui border border-border bg-card p-3 shadow-xs transition hover:border-primary/40"
                            >
                              <div className="font-medium text-foreground">{deal.title}</div>
                              <div className="mt-0.5 text-xs text-muted-foreground">{deal.contactName}</div>
                              <div className="mt-2 flex items-center justify-between gap-2">
                                <span className="text-sm font-semibold text-primary tabular-nums">{formatVnd(deal.value)}</span>
                                <div className="flex items-center gap-1.5">
                                  {deal.expectedCloseDate ? (
                                    <span className="text-[11px] text-muted-foreground">
                                      {formatVietnamDate(deal.expectedCloseDate)}
                                    </span>
                                  ) : null}
                                  <Avatar
                                    user={{ id: deal.ownerId, displayName: deal.ownerName, avatarUrl: deal.ownerAvatarUrl }}
                                    size="sm"
                                  />
                                </div>
                              </div>
                            </div>
                          )}
                        </Draggable>
                      );
                    })}
                    {provided.placeholder}
                  </div>
                )}
              </Droppable>
            </section>
          ))}
        </div>
      </DragDropContext>

      {sheetOpen ? (
        <DealSheet
          key="new"
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          workspaceId={workspaceId}
          role={role}
          currentUserId={currentUserId}
          members={members}
          stages={columns}
          onSaved={() => void load()}
        />
      ) : null}
    </div>
  );
}
