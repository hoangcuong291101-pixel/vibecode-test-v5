import { useCallback, useEffect, useState } from 'react';
import { Plus, TrendingUp, Users, Wallet } from 'lucide-react';
import type { OverviewResponse, OverviewScope } from 'backend/contract';
import type { Member, Role } from '../../../core/api/types';
import EmptyState from '../../../core/components/EmptyState';
import PageHeader from '../../../core/components/PageHeader';
import { Button } from '../../../core/components/ui/button';
import { formatVietnamDate } from '../../../core/helpers/dates';
import { navigate } from '../../../core/router';
import { ContactSheet, listLabels, type LabelDto } from '../../contacts/index';
import { DealSheet, formatVnd } from '../../deals/index';
import { getOverview } from '../overview.api';
import { calcStageBarWidth, isOverviewEmpty } from '../overview-ui';

type OverviewScreenProps = {
  workspaceId: number;
  currentUserId: number;
  role: Role;
  members: Member[];
};

export default function OverviewScreen({ workspaceId, currentUserId, role, members }: OverviewScreenProps) {
  const [scope, setScope] = useState<OverviewScope>('team');
  const [data, setData] = useState<OverviewResponse | null>(null);
  const [labels, setLabels] = useState<LabelDto[]>([]);
  const [contactSheetOpen, setContactSheetOpen] = useState(false);
  const [dealSheetOpen, setDealSheetOpen] = useState(false);

  const load = useCallback(async () => {
    const [ov, lb] = await Promise.all([getOverview(workspaceId, scope), listLabels(workspaceId)]);
    setData(ov);
    setLabels(lb);
  }, [workspaceId, scope]);

  useEffect(() => {
    void load();
  }, [load]);

  if (!data) {
    return <div className="py-12 text-center text-sm text-muted-foreground">Đang tải tổng quan…</div>;
  }

  const maxStageVal = Math.max(0, ...data.stages.map((s) => s.totalValue));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Tổng quan"
        actions={
          <div className="flex gap-1 rounded-ui bg-muted p-1">
            <Button
              type="button"
              size="sm"
              data-test="overview-scope-team"
              variant={scope === 'team' ? 'default' : 'ghost'}
              onClick={() => setScope('team')}
            >
              Nhóm
            </Button>
            <Button
              type="button"
              size="sm"
              data-test="overview-scope-mine"
              variant={scope === 'mine' ? 'default' : 'ghost'}
              onClick={() => setScope('mine')}
            >
              Của tôi
            </Button>
          </div>
        }
      />

      {isOverviewEmpty(data) ? (
        <EmptyState
          title="Nhóm chưa có khách hàng hoặc cơ hội nào"
          hint="Bắt đầu bằng cách thêm khách hàng đầu tiên hoặc tạo cơ hội bán hàng."
          action={
            <div className="flex flex-wrap justify-center gap-2">
              <Button data-test="overview-empty-add-contact" onClick={() => setContactSheetOpen(true)}>
                <Plus className="size-4" />
                Thêm khách hàng
              </Button>
              <Button variant="outline" data-test="overview-empty-add-deal" onClick={() => setDealSheetOpen(true)}>
                <Plus className="size-4" />
                Thêm cơ hội
              </Button>
            </div>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-card border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Đang mở ({data.openCount} cơ hội)</span>
                <Wallet className="size-4 text-primary" />
              </div>
              <div className="mt-2 text-2xl font-bold text-foreground tabular-nums">{formatVnd(data.openValue)}</div>
            </div>
            <div className="rounded-card border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Thắng tháng này ({data.wonCountThisMonth})</span>
                <TrendingUp className="size-4 text-success" />
              </div>
              <div className="mt-2 text-2xl font-bold text-success tabular-nums">{formatVnd(data.wonValueThisMonth)}</div>
            </div>
            <div className="rounded-card border border-border bg-card p-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>Khách mới tháng này</span>
                <Users className="size-4 text-primary" />
              </div>
              <div className="mt-2 text-2xl font-bold text-foreground tabular-nums">{data.newContactsThisMonth}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <section className="rounded-card border border-border bg-card p-5 lg:col-span-2">
              <h2 className="mb-4 text-base font-semibold">Phễu cơ hội theo giai đoạn</h2>
              <div className="space-y-3">
                {data.stages.map((st) => {
                  const pct = calcStageBarWidth(st.totalValue, maxStageVal);
                  return (
                    <div key={st.id} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium text-foreground">
                          {st.name} <span className="text-xs text-muted-foreground">({st.count})</span>
                        </span>
                        <span className="font-semibold text-foreground tabular-nums">{formatVnd(st.totalValue)}</span>
                      </div>
                      <progress
                        value={pct}
                        max={100}
                        aria-label={`${st.name}: ${pct}%`}
                        className="h-2.5 w-full overflow-hidden rounded-full [&::-moz-progress-bar]:bg-primary [&::-webkit-progress-bar]:bg-muted [&::-webkit-progress-value]:rounded-full [&::-webkit-progress-value]:bg-primary"
                      />
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-card border border-border bg-card p-5">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-base font-semibold">Việc hôm nay / quá hạn</h2>
                <button
                  type="button"
                  data-test="overview-all-followups"
                  onClick={() => navigate('/follow-ups')}
                  className="text-xs text-primary hover:underline"
                >
                  Xem tất cả
                </button>
              </div>
              {data.followUps.length === 0 ? (
                <p className="text-sm text-muted-foreground">Không có việc cần gọi hôm nay.</p>
              ) : (
                <ul className="space-y-2">
                  {data.followUps.map((f) => (
                    <li key={f.id}>
                      <button
                        type="button"
                        data-test={`overview-followup-${f.id}`}
                        onClick={() => navigate(`/contacts/${f.contactId}`)}
                        className="flex w-full items-start justify-between gap-2 rounded-ui border border-border p-2.5 text-left hover:bg-hover"
                      >
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">{f.title}</div>
                          <div className="truncate text-xs text-muted-foreground">{f.contactName}</div>
                        </div>
                        <span className={`shrink-0 text-xs font-medium ${f.overdue ? 'text-danger' : 'text-muted-foreground'}`}>
                          {formatVietnamDate(f.dueDate)}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}

      {contactSheetOpen ? (
        <ContactSheet
          key="ov-contact"
          open={contactSheetOpen}
          onOpenChange={setContactSheetOpen}
          workspaceId={workspaceId}
          role={role}
          currentUserId={currentUserId}
          members={members}
          labels={labels}
          onSaved={() => void load()}
        />
      ) : null}

      {dealSheetOpen ? (
        <DealSheet
          key="ov-deal"
          open={dealSheetOpen}
          onOpenChange={setDealSheetOpen}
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
