import { useState } from 'react';
import { toast } from 'sonner';
import { ApiError } from "../../../core/api/client";
import { listNotifications, markAllNotificationsRead, markNotificationRead } from "../../../core/api/inbox";
import type { Notification } from "../../../core/api/types";
import Avatar from "../../../core/components/Avatar";
import EmptyState from "../../../core/components/EmptyState";
import ErrorText from "../../../core/components/ErrorText";
import PageTitle from "../../../core/components/PageTitle";
import Pagination from "../../../core/components/Pagination";
import RefreshArea from "../../../core/components/RefreshArea";
import { Button } from "../../../core/components/ui/button";
import { Skeleton } from "../../../core/components/ui/skeleton";
import { cn } from "../../../core/lib/utils";
import { emitDataChanged } from "../../../core/lib/refresh";
import { navigate } from "../../../core/router";
import { getNotificationHandlers } from "../../../core/hooks";
import InvitationSheet from '../components/InvitationSheet';
import { useLoader } from "../../../core/hooks/use-loader";
import { formatRelativeTime } from '../relative-time';

// Text after the actor's name.
function describe(item: Notification): string {
  for (const handler of getNotificationHandlers()) {
    const custom = handler.describe?.(item);
    if (custom) return custom;
  }
  const team = item.workspace ? `“${item.workspace.name}”` : 'nhóm';
  switch (item.type) {
    case 'invited':
      return `mời bạn vào nhóm ${team}.`;
    case 'invite_accepted':
      return `đã nhận lời mời vào ${team}.`;
    case 'invite_declined':
      return `đã từ chối lời mời vào ${team}.`;
    default:
      return 'đã gửi một thông báo.';
  }
}

// #/notifications: newest first, paged. Clicking one marks it read and opens its task, the team page, or (for an invitation) the invitation sheet.
export function NotificationsScreen() {
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(false);
  const [invitationId, setInvitationId] = useState<number | null>(null);
  const result = useLoader(() => listNotifications(page), String(page));
  const data = result.data;
  const error = result.error;

  async function open(item: Notification) {
    try {
      if (!item.readAt) {
        await markNotificationRead(item.id);
        emitDataChanged();
      }
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Có lỗi, hãy thử lại.');
    }
    if (item.type === 'invited' && item.invitationId !== null) {
      setInvitationId(item.invitationId);
      return;
    }
    for (const handler of getNotificationHandlers()) {
      if (handler.onOpen?.(item)) return;
    }
    if (item.workspace) navigate(`/teams/${item.workspace.id}`);
  }

  async function readAll() {
    setBusy(true);
    try {
      await markAllNotificationsRead();
      emitDataChanged();
    } catch (caught) {
      toast.error(caught instanceof ApiError ? caught.message : 'Có lỗi, hãy thử lại.');
    } finally {
      setBusy(false);
    }
  }

  const pageCount = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <div className="flex flex-col gap-4">
      <PageTitle
        testPrefix="notifications"
        title="Thông báo"
        count={data?.unread}
        actions={
          data && data.unread > 0 ? (
            <Button data-test="notifications-read-all" variant="outline" onClick={readAll} busy={busy}>
              Đánh dấu đã đọc hết
            </Button>
          ) : undefined
        }
      />
      {error ? (
        <div>
          <ErrorText testId="notifications-error">{error}</ErrorText>
          <Button data-test="notifications-retry" variant="outline" className="mt-3" onClick={result.retry}>
            Thử lại
          </Button>
        </div>
      ) : data === undefined ? (
        result.showSkeleton ? (
          <div data-test="notifications-loading" className="flex flex-col gap-2" aria-busy="true" aria-label="Đang tải thông báo">
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
            <Skeleton className="h-16" />
          </div>
        ) : null
      ) : data.items.length === 0 ? (
        <EmptyState testId="notifications-empty" title="Chưa có thông báo." />
      ) : (
        <RefreshArea refreshing={result.refreshing}>
          <ul data-test="notifications-list" className="enter-list overflow-hidden rounded-card border border-border bg-surface">
            {data.items.map((item) => (
              <li key={item.id} className="border-b border-border last:border-b-0">
                <button
                  type="button"
                  data-test="notifications-row"
                  data-id={item.id}
                  onClick={() => open(item)}
                  className={cn('flex w-full items-center gap-3 px-4 py-4 text-left transition-colors', item.readAt ? 'hover:bg-accent' : 'bg-hover hover:bg-line')}
                >
                  {item.readAt ? <span className="size-2 shrink-0" aria-hidden="true" /> : <span data-test="notifications-unread" role="img" aria-label="Chưa đọc" className="size-2 shrink-0 rounded-full bg-danger" />}
                  <Avatar user={item.actor} size="sm" />
                  <span className={cn('min-w-0 flex-1 wrap-anywhere', !item.readAt && 'font-semibold')}>
                    <b>{item.actor.displayName}</b> {describe(item)}
                    <span className="mt-1 block text-sm font-normal text-muted-foreground">{formatRelativeTime(item.createdAt)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
          <Pagination testPrefix="notifications" page={page} pageCount={pageCount} onPageChange={setPage} />
        </RefreshArea>
      )}
      <InvitationSheet invitationId={invitationId} onClose={() => setInvitationId(null)} />
    </div>
  );
}
