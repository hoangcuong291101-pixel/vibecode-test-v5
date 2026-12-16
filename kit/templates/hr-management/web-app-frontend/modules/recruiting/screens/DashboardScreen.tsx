import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CalendarPlus, ChevronLeft, ChevronRight, ExternalLink, FilePlus2, UserPlus } from 'lucide-react';
import { hrApi, type InterviewItem, type TaskItem } from '../../../core/api/hr';
import { Button } from '../../../core/components/ui/button';
import { Card } from '../../../core/components/ui/card';
import EmptyState from '../../../core/components/EmptyState';
import { AddCandidateSheet } from '../components/HrSheets';
import { InitialsAvatar } from '../../../core/components/TintChip';
import { useAuth } from '../../auth/index';
import { navigate } from '../../../core/router';
import { isRecruiterOrAdmin, type Role } from '../../../core/hr-roles';
import { formatVnDate, formatVnTime, INTERVIEW_FORMAT_LABELS, SOURCE_LABELS, todayVn } from '../hr-format';
import { cn } from '../../../core/lib/utils';

type OverviewData = {
  full: boolean;
  openJobsCount?: number;
  unscreenedCount?: number;
  newApps7d?: number;
  newAppsDelta?: number;
  screeningPassRate?: number;
  myOpenTasksCount: number;
  todayInterviewsCount: number;
  weekInterviewsCount: number;
  weeklySeries?: { label: string; total: number; passed: number }[];
  sourceBreakdown?: { source: string; total: number; passed: number }[];
};

function addDays(dateStr: string, days: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

const WEEKDAY_VI = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

export default function DashboardScreen({ workspaceId, role }: { workspaceId: number; role: Role }) {
  const { user } = useAuth();
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [interviews, setInterviews] = useState<InterviewItem[]>([]);
  const [careersSlug, setCareersSlug] = useState('');
  const [selectedDay, setSelectedDay] = useState(todayVn());
  const [weekStart, setWeekStart] = useState(() => addDays(todayVn(), -((new Date().getDay() + 6) % 7)));
  const [addOpen, setAddOpen] = useState(false);

  const load = useCallback(async () => {
    const [ov, tk, iv, st] = await Promise.all([
      hrApi.getOverview(workspaceId),
      hrApi.listMyTasks(workspaceId),
      hrApi.listInterviews(workspaceId, { from: weekStart, to: addDays(weekStart, 6) }),
      hrApi.getSettings(workspaceId).catch(() => null),
    ]);
    setOverview(ov as unknown as OverviewData);
    setTasks(tk.items);
    setInterviews(iv.items.filter((i) => i.status === 'scheduled'));
    if (st) setCareersSlug(st.careersSlug);
  }, [workspaceId, weekStart]);

  useEffect(() => {
    load();
  }, [load]);

  async function toggleTask(t: TaskItem) {
    await hrApi.updateTask(workspaceId, t.id, { done: t.done === 0 });
    load();
  }

  const today = todayVn();
  const days = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const dayInterviews = interviews.filter((i) => {
    const d = new Date(new Date(i.scheduledAt).getTime() + 7 * 3600_000).toISOString().slice(0, 10);
    return d === selectedDay;
  });

  if (overview?.full && overview.openJobsCount === 0 && overview.newApps7d === 0 && tasks.length === 0) {
    return (
      <div className="space-y-6">
        <div className="border-b border-border pb-5">
          <h1 data-test="dashboard-title" className="text-[28px] font-semibold">Tổng quan</h1>
          <p className="mt-1 text-sm text-muted-foreground">Chào {user?.displayName}, bắt đầu tuyển dụng cho doanh nghiệp của bạn.</p>
        </div>
        <EmptyState
          title="Chưa có tin tuyển dụng. Đăng tin đầu tiên để bắt đầu nhận hồ sơ."
          action={
            <Button data-test="dashboard-tao-tin-tuyen-dung" onClick={() => navigate('/jobs/new')}>Tạo tin tuyển dụng</Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      {/* Left column */}
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border pb-5">
          <div>
            <h1 data-test="dashboard-title" className="text-[28px] font-semibold">Tổng quan</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Chào {user?.displayName}, hôm nay có {overview?.todayInterviewsCount ?? 0} buổi phỏng vấn
              {overview?.full ? ` và ${overview.unscreenedCount ?? 0} hồ sơ mới chờ sàng lọc.` : '.'}
            </p>
          </div>
          {careersSlug && (
            <Button data-test="dashboard-xem-trang-tuyen-dung"
              variant="outline"
              onClick={() => window.open(`#/careers/${careersSlug}`, '_blank')}
            >
              <span>Xem trang tuyển dụng</span>
              <ExternalLink className="size-4" aria-hidden="true" />
            </Button>
          )}
        </div>

        {/* My Tasks */}
        <Card className="p-5">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-lg font-semibold">Việc của tôi</h2>
            <span className="text-sm text-muted-foreground">{tasks.length} việc chưa xong</span>
          </div>
          {tasks.length === 0 ? (
            <p className="py-4 text-sm text-muted-foreground">Bạn đã hoàn thành hết việc được giao.</p>
          ) : (
            <div className="divide-y divide-border">
              {tasks.slice(0, 5).map((t) => {
                const isToday = t.dueDate === today;
                const isOverdue = t.dueDate && t.dueDate < today;
                return (
                  <div key={t.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="flex items-center gap-3">
                      <input aria-label="Đánh dấu hoàn thành" data-test="dashboard-toggle-task"
                        type="checkbox"
                        checked={t.done === 1}
                        onChange={() => toggleTask(t)}
                        className="size-4 rounded border-border"
                      />
                      <InitialsAvatar name={t.assigneeName} size="sm" />
                      <div>
                        <button data-test="dashboard-button"
                          type="button"
                          onClick={() => {
                            if (t.candidateId) {
                              navigate(`/candidates/${t.candidateId}`, { tab: t.kind === 'scorecard' ? 'scorecards' : 'tasks' });
                            }
                          }}
                          className="text-left text-[15px] font-medium hover:text-[var(--color-primary)]"
                        >
                          {t.title}
                        </button>
                        {t.candidateName && <p className="text-xs text-muted-foreground">{t.candidateName}</p>}
                      </div>
                    </div>
                    {t.dueDate && (
                      <span
                        className={cn(
                          'text-xs font-medium',
                          isOverdue || isToday ? 'text-destructive' : 'text-muted-foreground',
                        )}
                      >
                        {isToday ? 'Hạn hôm nay' : formatVnDate(t.dueDate)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {overview?.full && (
          <>
            {/* 3 KPI cards */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Card className="p-4">
                <p className="text-sm text-muted-foreground">Tin đang tuyển</p>
                <p className="mt-1 text-[28px] font-semibold tabular-nums">{overview.openJobsCount ?? 0}</p>
                <p className="mt-1 text-xs text-muted-foreground">Đang mở trên trang tuyển dụng</p>
              </Card>
              <Card className="p-4">
                <p className="text-sm text-muted-foreground">Hồ sơ mới 7 ngày</p>
                <p className="mt-1 text-[28px] font-semibold tabular-nums">{overview.newApps7d ?? 0}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {(overview.newAppsDelta ?? 0) >= 0 ? `+${overview.newAppsDelta}` : overview.newAppsDelta} so với 7 ngày trước
                </p>
              </Card>
              <Card className="p-4">
                <p className="text-sm text-muted-foreground">Tỉ lệ qua sàng lọc</p>
                <p className="mt-1 text-[28px] font-semibold tabular-nums">{overview.screeningPassRate ?? 0}%</p>
                <p className="mt-1 text-xs text-muted-foreground">Tính trên tổng hồ sơ</p>
              </Card>
            </div>

            {/* Weekly chart */}
            <Card className="p-5">
              <h2 className="mb-4 text-lg font-semibold">Hồ sơ mới theo tuần</h2>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={overview.weeklySeries ?? []}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-line)" />
                    <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                    <Tooltip />
                    <Bar dataKey="total" name="Tổng hồ sơ" fill="var(--chart-track)" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="passed" name="Qua sàng lọc" fill="var(--chart-bar)" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </Card>

            {/* Source breakdown */}
            <Card className="p-5">
              <h2 className="mb-4 text-lg font-semibold">Nguồn ứng viên</h2>
              <div className="space-y-3">
                {(overview.sourceBreakdown ?? []).map((s) => {
                  const maxTotal = Math.max(1, ...(overview.sourceBreakdown ?? []).map((x) => x.total));
                  const totalPct = Math.round((s.total / maxTotal) * 100);
                  const passPct = Math.round((s.passed / maxTotal) * 100);
                  return (
                    <div key={s.source} className="grid grid-cols-[130px_1fr_48px] items-center gap-3 text-sm">
                      <span className="truncate text-muted-foreground">{SOURCE_LABELS[s.source] ?? s.source}</span>
                      <svg viewBox="0 0 100 10" preserveAspectRatio="none" className="h-3 w-full overflow-hidden rounded-full bg-page" aria-hidden="true">
                        <rect x="0" y="0" width={totalPct} height="10" rx="5" fill="var(--chart-track)" />
                        <rect x="0" y="0" width={passPct} height="10" rx="5" fill="var(--chart-bar)" />
                      </svg>
                      <span className="text-right font-medium tabular-nums">{s.total}</span>
                    </div>
                  );
                })}
              </div>
            </Card>
          </>
        )}
      </div>

      {/* Right column */}
      <div className="space-y-6 lg:border-l lg:border-border lg:pl-8">
        {isRecruiterOrAdmin(role) && (
          <div>
            <h2 className="mb-3 text-lg font-semibold">Thao tác nhanh</h2>
            <div className="grid grid-cols-3 gap-3">
              <button data-test="dashboard-dang-tin-moi-dang"
                type="button"
                onClick={() => navigate('/jobs/new')}
                className="flex h-[180px] flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] bg-[var(--tile-1)] p-3 text-center text-[var(--on-tile)]"
              >
                <span className="grid size-14 place-items-center rounded-full bg-[var(--tile-ring)]">
                  <FilePlus2 className="size-7" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold">Đăng tin mới</p>
                  <p className="text-xs">{overview?.openJobsCount ?? 0} đang tuyển</p>
                </div>
              </button>
              <button data-test="dashboard-them-ung-vien-cho"
                type="button"
                onClick={() => setAddOpen(true)}
                className="flex h-[180px] flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] bg-[var(--tile-2)] p-3 text-center text-[var(--on-tile)]"
              >
                <span className="grid size-14 place-items-center rounded-full bg-[var(--tile-ring)]">
                  <UserPlus className="size-7" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold">Thêm ứng viên</p>
                  <p className="text-xs">{overview?.unscreenedCount ?? 0} chờ duyệt</p>
                </div>
              </button>
              <button data-test="dashboard-len-lich-buoi-tuan"
                type="button"
                onClick={() => navigate('/interviews')}
                className="flex h-[180px] flex-col items-center justify-center gap-3 rounded-[var(--radius-card)] bg-[var(--tile-3)] p-3 text-center text-[var(--on-tile)]"
              >
                <span className="grid size-14 place-items-center rounded-full bg-[var(--tile-ring)]">
                  <CalendarPlus className="size-7" aria-hidden="true" />
                </span>
                <div>
                  <p className="text-sm font-semibold">Lên lịch</p>
                  <p className="text-xs">{overview?.weekInterviewsCount ?? 0} buổi tuần</p>
                </div>
              </button>
            </div>
          </div>
        )}

        {/* Week strip */}
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Lịch phỏng vấn</h2>
            <div className="flex items-center gap-1">
              <Button data-test="dashboard-tuan-truoc" variant="ghost" size="icon" aria-label="Tuần trước" onClick={() => setWeekStart(addDays(weekStart, -7))}>
                <ChevronLeft className="size-4" aria-hidden="true" />
              </Button>
              <Button data-test="dashboard-tuan-sau" variant="ghost" size="icon" aria-label="Tuần sau" onClick={() => setWeekStart(addDays(weekStart, 7))}>
                <ChevronRight className="size-4" aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-7 gap-1.5">
            {days.map((d) => {
              const dt = new Date(`${d}T00:00:00Z`);
              const wd = WEEKDAY_VI[dt.getUTCDay()];
              const dayNum = d.slice(8, 10);
              const selected = d === selectedDay;
              return (
                <button data-test="dashboard-selected-day"
                  key={d}
                  type="button"
                  onClick={() => setSelectedDay(d)}
                  className={cn(
                    'flex h-16 flex-col items-center justify-center rounded-[var(--radius-ui)] text-sm transition-colors',
                    selected ? 'bg-surface font-semibold shadow-sm text-[var(--color-primary)]' : 'hover:bg-hover text-muted-foreground',
                  )}
                >
                  <span className="text-xs">{wd}</span>
                  <span className="mt-1 text-base tabular-nums">{dayNum}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Upcoming interviews for selected day */}
        <div className="space-y-3">
          <h3 className="text-sm font-medium text-muted-foreground">Phỏng vấn ngày {formatVnDate(selectedDay)}</h3>
          {dayInterviews.length === 0 ? (
            <p className="text-sm text-muted-foreground">Không có buổi phỏng vấn nào trong ngày này.</p>
          ) : (
            dayInterviews.map((iv) => (
              <Card key={iv.id} className="flex items-center justify-between gap-3 p-3.5">
                <div className="flex items-center gap-3">
                  <div className="grid size-12 shrink-0 place-items-center rounded-full border border-border text-sm font-semibold tabular-nums">
                    {selectedDay.slice(8, 10)}
                  </div>
                  <div>
                    <button data-test="dashboard-action"
                      type="button"
                      onClick={() => navigate(`/candidates/${iv.candidateId}`, { tab: 'scorecards' })}
                      className="text-left text-[15px] font-medium hover:text-[var(--color-primary)]"
                    >
                      {iv.candidateName}, {iv.title}
                    </button>
                    <p className="text-xs text-muted-foreground">
                      {iv.jobTitle}, {INTERVIEW_FORMAT_LABELS[iv.format] ?? iv.format}
                    </p>
                  </div>
                </div>
                <span className="text-xs font-medium text-muted-foreground tabular-nums">{formatVnTime(iv.scheduledAt)}</span>
              </Card>
            ))
          )}
        </div>
      </div>

      <AddCandidateSheet
        workspaceId={workspaceId}
        open={addOpen}
        onOpenChange={setAddOpen}
        onSaved={load}
      />
    </div>
  );
}
