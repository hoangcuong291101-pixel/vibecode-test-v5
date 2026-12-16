import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { hrApi, type InterviewItem } from '../../../core/api/hr';
import { listMembers } from '../../../core/api/workspaces';
import type { Member } from '../../../core/api/types';
import { Button } from '../../../core/components/ui/button';
import { Card } from '../../../core/components/ui/card';
import EmptyState from '../../../core/components/EmptyState';
import { InitialsAvatar, TintChip } from '../../../core/components/TintChip';
import { navigate } from '../../../core/router';
import { isRecruiterOrAdmin, type Role } from '../../../core/hr-roles';
import { formatVnDate, formatVnTime, INTERVIEW_FORMAT_LABELS, todayVn } from '../../recruiting/index';
import { cn } from '../../../core/lib/utils';

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const WEEKDAY_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export default function InterviewsScreen({ workspaceId, role }: { workspaceId: number; role: Role }) {
  const [tab, setTab] = useState<'list' | 'grid'>('list');
  const [weekStart, setWeekStart] = useState(() => addDays(todayVn(), -((new Date().getDay() + 6) % 7)));
  const [onlyMine, setOnlyMine] = useState(!isRecruiterOrAdmin(role));
  const [items, setItems] = useState<InterviewItem[]>([]);
  const [members, setMembers] = useState<Member[]>([]);

  const weekEnd = addDays(weekStart, 6);
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const today = todayVn();

  const load = useCallback(async () => {
    const [ivRes, mItems] = await Promise.all([
      hrApi.listInterviews(workspaceId, { from: weekStart, to: weekEnd, mine: onlyMine ? '1' : undefined }),
      listMembers(workspaceId),
    ]);
    setItems(ivRes.items);
    setMembers(mItems);
  }, [workspaceId, weekStart, weekEnd, onlyMine]);

  useEffect(() => {
    load();
  }, [load]);

  const toLocalDate = (iso: string) => new Date(new Date(iso).getTime() + 7 * 3600_000).toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <h1 data-test="interviews-title" className="text-[28px] font-semibold">Lịch phỏng vấn</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {formatVnDate(weekStart)} đến {formatVnDate(weekEnd)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {isRecruiterOrAdmin(role) && (
            <label className="flex items-center gap-2 text-sm">
              <input data-test="interviews-only-mine" type="checkbox" checked={onlyMine} onChange={(e) => setOnlyMine(e.target.checked)} />
              <span>Chỉ lịch của tôi</span>
            </label>
          )}
          <div className="flex items-center gap-1">
            <Button data-test="interviews-tuan-truoc" variant="outline" size="icon" aria-label="Tuần trước" onClick={() => setWeekStart(addDays(weekStart, -7))}>
              <ChevronLeft className="size-4" aria-hidden="true" />
            </Button>
            <Button data-test="interviews-tuan-nay" variant="outline" size="sm" onClick={() => setWeekStart(addDays(today, -((new Date().getDay() + 6) % 7)))}>
              Tuần này
            </Button>
            <Button data-test="interviews-tuan-sau" variant="outline" size="icon" aria-label="Tuần sau" onClick={() => setWeekStart(addDays(weekStart, 7))}>
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <div className="flex rounded-[var(--radius-ui)] border border-border bg-surface p-0.5">
            <button data-test="interviews-danh-sach"
              type="button"
              onClick={() => setTab('list')}
              className={cn('rounded-[6px] px-3 py-1 text-sm', tab === 'list' && 'bg-[var(--primary-bg)] font-medium text-on-primary')}
            >
              Danh sách
            </button>
            <button data-test="interviews-theo-nguoi-phong-van"
              type="button"
              onClick={() => setTab('grid')}
              className={cn('rounded-[6px] px-3 py-1 text-sm', tab === 'grid' && 'bg-[var(--primary-bg)] font-medium text-on-primary')}
            >
              Theo người phỏng vấn
            </button>
          </div>
        </div>
      </div>

      {tab === 'list' ? (
        items.length === 0 ? (
          <EmptyState title="Chưa có buổi phỏng vấn nào tuần này. Lên lịch từ hồ sơ ứng viên." />
        ) : (
          <Card className="divide-y divide-border overflow-hidden">
            {items.map((iv) => {
              const d = toLocalDate(iv.scheduledAt);
              return (
                <div key={iv.id} className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 hover:bg-hover">
                  <div className="flex items-center gap-4">
                    <div className="grid size-12 shrink-0 place-items-center rounded-full border border-border text-sm font-semibold tabular-nums">
                      {d.slice(8, 10)}/{d.slice(5, 7)}
                    </div>
                    <div>
                      <button data-test="interviews-action"
                        type="button"
                        onClick={() => navigate(`/candidates/${iv.candidateId}`, { tab: 'scorecards' })}
                        className="text-left text-base font-medium hover:text-[var(--color-primary)]"
                      >
                        {iv.candidateName} · {iv.title}
                      </button>
                      <p className="text-sm text-muted-foreground">
                        {iv.jobTitle}, {INTERVIEW_FORMAT_LABELS[iv.format]} · {formatVnTime(iv.scheduledAt)} ({iv.durationMinutes} phút)
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <TintChip color={iv.status === 'cancelled' ? 'gray' : iv.submittedCount === iv.totalInterviewers ? 'green' : 'yellow'}>
                      {iv.status === 'cancelled' ? 'Đã huỷ' : `Đã chấm ${iv.submittedCount}/${iv.totalInterviewers}`}
                    </TintChip>
                    {isRecruiterOrAdmin(role) && iv.status === 'scheduled' && (
                      <Button data-test="interviews-huy-buoi"
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          await hrApi.cancelInterview(workspaceId, iv.id);
                          toast.success('Đã huỷ buổi phỏng vấn.');
                          load();
                        }}
                      >
                        Huỷ buổi
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>
        )
      ) : (
        <Card className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="w-56 p-3 text-left font-medium text-muted-foreground">Người phỏng vấn</th>
                {days.map((d) => {
                  const dt = new Date(`${d}T00:00:00Z`);
                  const wd = WEEKDAY_VI[dt.getUTCDay()];
                  const isToday = d === today;
                  return (
                    <th key={d} className="p-2 text-center font-medium">
                      <span
                        className={cn(
                          'inline-block rounded-[var(--radius-ui)] px-2.5 py-1 tabular-nums',
                          isToday && 'bg-[var(--primary-bg)] text-on-primary',
                        )}
                      >
                        {wd} {d.slice(8, 10)}
                      </span>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {members.map((m) => (
                <tr key={m.userId}>
                  <td className="p-3">
                    <div className="flex items-center gap-2.5">
                      <InitialsAvatar name={m.displayName} size="sm" />
                      <span className="font-medium">{m.displayName}</span>
                    </div>
                  </td>
                  {days.map((d) => {
                    const dt = new Date(`${d}T00:00:00Z`);
                    const isWeekend = dt.getUTCDay() === 0 || dt.getUTCDay() === 6;
                    const cellItems = items.filter(
                      (iv) => iv.status === 'scheduled' && toLocalDate(iv.scheduledAt) === d && iv.interviewers.some((x) => x.userId === m.userId),
                    );
                    return (
                      <td key={d} className={cn('p-1.5 align-top', isWeekend && 'bg-page')}>
                        <div className="space-y-1">
                          {cellItems.map((iv) => (
                            <button data-test="interviews-navigate"
                              key={iv.id}
                              type="button"
                              onClick={() => navigate(`/candidates/${iv.candidateId}`, { tab: 'scorecards' })}
                              className="block w-full rounded-[6px] bg-[var(--tint-blue-bg)] px-2 py-1 text-left text-xs text-[var(--tint-blue-ink)] hover:opacity-90"
                            >
                              <span className="font-medium tabular-nums">{formatVnTime(iv.scheduledAt)}</span> {iv.candidateName}
                            </button>
                          ))}
                        </div>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}
