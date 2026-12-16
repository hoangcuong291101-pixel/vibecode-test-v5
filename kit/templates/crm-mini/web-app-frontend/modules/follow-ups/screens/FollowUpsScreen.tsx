import { useCallback, useEffect, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { FollowUpTab } from 'backend/contract';
import type { Member, Role } from '../../../core/api/types';
import EmptyState from '../../../core/components/EmptyState';
import PageHeader from '../../../core/components/PageHeader';
import { Button } from '../../../core/components/ui/button';
import { formatVietnamDate } from '../../../core/helpers/dates';
import { navigate } from '../../../core/router';
import { deleteFollowUp, listFollowUps, updateFollowUp, type FollowUpDto } from '../follow-ups.api';
import { canAssignFollowUp, isFollowUpOverdue } from '../follow-ups-ui';
import FollowUpSheet from '../components/FollowUpSheet';

type FollowUpsScreenProps = {
  workspaceId: number;
  currentUserId: number;
  role: Role;
  members: Member[];
  onCountsChanged?: (counts: Record<FollowUpTab, number>) => void;
};

const TABS: Array<{ id: FollowUpTab; label: string }> = [
  { id: 'today', label: 'Hôm nay' },
  { id: 'overdue', label: 'Quá hạn' },
  { id: 'upcoming', label: 'Sắp tới' },
  { id: 'done', label: 'Đã xong' },
];

export default function FollowUpsScreen({
  workspaceId,
  currentUserId,
  role,
  members,
  onCountsChanged,
}: FollowUpsScreenProps) {
  const [tab, setTab] = useState<FollowUpTab>('today');
  const [ownerFilter, setOwnerFilter] = useState<number>(currentUserId);
  const [items, setItems] = useState<FollowUpDto[]>([]);
  const [counts, setCounts] = useState<Record<FollowUpTab, number>>({ today: 0, overdue: 0, upcoming: 0, done: 0 });
  const [sheetOpen, setSheetOpen] = useState(false);

  const canFilterOwner = canAssignFollowUp(role);

  const load = useCallback(async () => {
    const res = await listFollowUps(workspaceId, tab, canFilterOwner ? ownerFilter : undefined);
    setItems(res.items);
    setCounts(res.counts);
    onCountsChanged?.(res.counts);
  }, [workspaceId, tab, canFilterOwner, ownerFilter, onCountsChanged]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleToggleDone(item: FollowUpDto) {
    await updateFollowUp(workspaceId, item.id, { done: !item.doneAt });
    void load();
  }

  async function handleDelete(id: number) {
    await deleteFollowUp(workspaceId, id);
    void load();
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Nhắc gọi lại"
        actions={
          <Button data-test="followups-add" onClick={() => setSheetOpen(true)}>
            <Plus className="size-4" />
            Thêm nhắc việc
          </Button>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1 rounded-ui bg-muted p-1">
          {TABS.map((t) => (
            <Button
              key={t.id}
              type="button"
              size="sm"
              data-test={`followups-tab-${t.id}`}
              variant={tab === t.id ? 'default' : 'ghost'}
              onClick={() => setTab(t.id)}
            >
              {t.label} ({counts[t.id]})
            </Button>
          ))}
        </div>

        {canFilterOwner ? (
          <select
            aria-label="Xem nhắc việc theo nhân viên"
            data-test="followups-filter-owner"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(Number(e.target.value))}
            className="h-9 rounded-ui border border-border bg-field px-3 text-sm"
          >
            {members.map((m) => (
              <option key={m.userId} value={m.userId}>
                {m.displayName}
              </option>
            ))}
          </select>
        ) : null}
      </div>

      {items.length === 0 ? (
        <EmptyState
          title="Không có nhắc việc nào trong mục này"
          hint="Thêm nhắc gọi lại để không bỏ lỡ lịch hẹn với khách hàng."
        />
      ) : (
        <ul className="divide-y divide-border rounded-card border border-border bg-card">
          {items.map((item) => {
            const overdue = isFollowUpOverdue(item.dueDate, item.dueTime, item.doneAt);
            return (
              <li key={item.id} className="flex items-center gap-3 px-4 py-3">
                <button
                  type="button"
                  aria-label={item.doneAt ? 'Bỏ đánh dấu xong' : 'Đánh dấu đã xong'}
                  data-test={`followup-toggle-${item.id}`}
                  onClick={() => void handleToggleDone(item)}
                  className={`flex size-5 shrink-0 items-center justify-center rounded border transition ${
                    item.doneAt ? 'border-primary bg-primary text-primary-foreground' : 'border-border hover:border-primary'
                  }`}
                >
                  {item.doneAt ? <Check className="size-3.5" /> : null}
                </button>
                <div className="min-w-0 flex-1">
                  <div className={`text-sm font-medium ${item.doneAt ? 'line-through text-muted-foreground' : 'text-foreground'}`}>
                    {item.title}
                  </div>
                  <button
                    type="button"
                    data-test={`followup-contact-link-${item.id}`}
                    onClick={() => navigate(`/contacts/${item.contactId}`)}
                    className="text-xs text-primary hover:underline"
                  >
                    {item.contactName}
                  </button>
                </div>
                <span className={`text-xs font-medium ${overdue ? 'text-danger' : 'text-muted-foreground'}`}>
                  {formatVietnamDate(item.dueDate)}
                  {item.dueTime ? ` ${item.dueTime}` : ''}
                </span>
                <Button
                  type="button"
                  size="icon"
                  variant="ghost"
                  aria-label="Xoá nhắc việc"
                  data-test={`followup-delete-${item.id}`}
                  onClick={() => void handleDelete(item.id)}
                >
                  <Trash2 className="size-4 text-muted-foreground hover:text-danger" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}

      {sheetOpen ? (
        <FollowUpSheet
          key="new"
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          workspaceId={workspaceId}
          role={role}
          currentUserId={currentUserId}
          members={members}
          onSaved={() => void load()}
        />
      ) : null}
    </div>
  );
}
