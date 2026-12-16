// Adapted from greatstack-pm (MIT): src/pages/Team.jsx (page head + tabs)
import { useCallback, useEffect, useState } from 'react';
import { UserPlus } from 'lucide-react';
import { getWorkspace } from "../../../core/api/workspaces";
import type { Workspace } from "../../../core/api/types";
import PageTitle from "../../../core/components/PageTitle";
import TeamSwatch from "../../../core/components/TeamSwatch";
import { Button } from "../../../core/components/ui/button";
import { Skeleton } from "../../../core/components/ui/skeleton";
import ErrorText from "../../../core/components/ErrorText";
import { useDataChanged } from "../../../core/lib/refresh";
import { cn } from "../../../core/lib/utils";
import { setQuery, useRoute } from "../../../core/router";
import { useDelayedFlag } from "../../../core/hooks/use-loader";
import { getTeamTabs } from "../../../core/hooks";
import { can, canViewTeam } from '../roles';
import InviteSheet from '../components/InviteSheet';
import MembersTab from '../components/MembersTab';
import SettingsTab from '../components/SettingsTab';
import { errorMessage } from '../format';

const BASE_TABS = [
  { key: 'members', label: 'Thành viên' },
  { key: 'settings', label: 'Cài đặt nhóm' },
];

export function TeamScreen({ workspaceId }: { workspaceId: number }) {
  const { query } = useRoute();
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [error, setError] = useState<string>();
  const [inviting, setInviting] = useState(false);

  const load = useCallback(() => {
    getWorkspace(workspaceId)
      .then((result) => {
        setWorkspace(result);
        setError(undefined);
      })
      .catch((caught) => setError(errorMessage(caught)));
  }, [workspaceId]);

  useEffect(() => {
    setWorkspace(null);
    load();
  }, [load]);
  useDataChanged(load);
  const showSkeleton = useDelayedFlag(workspace === null && !error);

  if (error && !workspace) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <h1 data-test="team-missing" className="text-2xl font-semibold">Không tìm thấy nhóm.</h1>
        <ErrorText testId="team-error">{error}</ErrorText>
        <Button data-test="team-back" asChild className="mt-6">
          <a data-test="team-back" href="#/">Về Việc của tôi</a>
        </Button>
      </div>
    );
  }
  if (!workspace) {
    if (!showSkeleton) return null;
    return (
      <div data-test="team-loading" className="flex flex-col gap-4" aria-busy="true" aria-label="Đang tải">
        <Skeleton className="h-12 w-72" />
        <Skeleton className="h-10 w-full max-w-xl" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (!canViewTeam(workspace.role)) {
    return (
      <div className="mx-auto max-w-xl py-12 text-center">
        <h1 data-test="team-forbidden" className="text-2xl font-semibold">Bạn không xem được trang nhóm này.</h1>
        <p className="mt-2 text-muted-foreground">Chỉ Chủ nhóm và Quản lý xem được.</p>
        <Button data-test="team-back" asChild className="mt-6">
          <a data-test="team-back" href="#/">Về Việc của tôi</a>
        </Button>
      </div>
    );
  }

  const extraTabs = getTeamTabs();
  const tabs = [...extraTabs.map((item) => ({ key: item.id, label: item.label })), ...BASE_TABS];
  const defaultTab = tabs[0]?.key ?? 'members';
  const requested = query.get('tab');
  // The old "Vai trò & quyền" tab (?tab=roles) now lives at the bottom of Thành viên.
  const tab = requested === 'roles' ? 'members' : tabs.some((item) => item.key === requested) ? (requested as string) : defaultTab;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-2">
        <PageTitle
          testPrefix="team"
          title={workspace.name}
          count={workspace.openTaskCount}
          lead={<TeamSwatch color={workspace.color} size="xl" />}
          actions={
            tab === 'members' && can(workspace.role, 'invite.manage') ? (
              <Button data-test="team-members-invite" onClick={() => setInviting(true)}>
                <UserPlus aria-hidden="true" />
                Mời thành viên
              </Button>
            ) : undefined
          }
        />
        <p className="text-sm text-muted-foreground">
          <button
            type="button"
            className={cn('rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring', workspace.overdueCount > 0 && 'font-medium text-destructive')}
            data-test="team-overdue"
            onClick={() => setQuery({ tab: null, task: null, ws: null, page: null, status: null, due: 'overdue', assignee: null })}
          >
            {workspace.overdueCount} quá hạn
          </button>
          ,{' '}
          <button
            type="button"
            className="rounded-sm hover:underline focus-visible:outline-2 focus-visible:outline-ring"
            data-test="team-unassigned"
            onClick={() => setQuery({ tab: null, task: null, ws: null, page: null, status: null, assignee: 'none', due: null })}
          >
            {workspace.unassignedCount} chưa giao
          </button>
        </p>
      </div>
      <div role="tablist" aria-label="Trang nhóm" className="flex flex-wrap gap-1 border-b border-border">
        {tabs.map((item) => {
          const selected = item.key === tab;
          return (
            <button
              key={item.key}
              type="button"
              role="tab"
              data-test={`team-tab-${item.key}`}
              aria-selected={selected}
              onClick={() => setQuery({ tab: item.key === defaultTab ? null : item.key, task: null, ws: null })}
              className={cn(
                '-mb-px h-10 border-b-2 px-4 text-sm font-semibold outline-none transition-colors focus-visible:ring-[3px] focus-visible:ring-ring/50',
                selected ? 'border-foreground text-foreground' : 'border-transparent font-medium text-muted-foreground hover:text-foreground',
              )}
            >
              {item.label}
            </button>
          );
        })}
      </div>
      <div key={tab} className="animate-fade-in">
        {extraTabs.map((ext) => (tab === ext.id ? <div key={ext.id}>{ext.render({ workspace })}</div> : null))}
        {tab === 'members' && <MembersTab workspace={workspace} />}
        {tab === 'settings' && <SettingsTab workspace={workspace} />}
      </div>
      <InviteSheet open={inviting} onOpenChange={setInviting} workspaceId={workspace.id} />
    </div>
  );
}
