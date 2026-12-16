import { useCallback, useEffect, useState } from 'react';
import { Bell, ChevronDown, Kanban, LayoutDashboard, LogOut, Menu, Settings, SlidersHorizontal, UserCog, Users, UsersRound, X } from 'lucide-react';
import { createWorkspace, listMembers, listWorkspaces } from './api/workspaces';
import type { Member, Role, Workspace } from './api/types';
import { appName } from './app-config';
import ModeToggle from './components/ModeToggle';
import { Button } from './components/ui/button';
import { Toaster } from './components/ui/sonner';
import { formatVietnamDate } from './helpers/dates';
import { navigate, useRoute } from './router';
import { AuthGate, useAuth } from '../modules/auth/index';
import { AccountScreen } from '../modules/account/index';
import { TeamScreen } from '../modules/team-workspace/index';
import { ContactDetailScreen, ContactsScreen } from '../modules/contacts/index';
import { DealDetailScreen, DealsBoardScreen, PipelineSettingsScreen, formatVnd, listDealsByContact, type DealDto } from '../modules/deals/index';
import { FollowUpSheet, FollowUpsScreen, getSidebarBadgeCount, listFollowUps, listFollowUpsByContact, updateFollowUp, type FollowUpDto } from '../modules/follow-ups/index';
import { OverviewScreen } from '../modules/overview/index';

function ContactRelatedSidebar({
  workspaceId,
  contactId,
  currentUserId,
  role,
  members,
}: {
  workspaceId: number;
  contactId: number;
  currentUserId: number;
  role: Role;
  members: Member[];
}) {
  const [deals, setDeals] = useState<DealDto[]>([]);
  const [followUps, setFollowUps] = useState<FollowUpDto[]>([]);
  const [followUpOpen, setFollowUpOpen] = useState(false);

  const load = useCallback(async () => {
    const [d, f] = await Promise.all([
      listDealsByContact(workspaceId, contactId),
      listFollowUpsByContact(workspaceId, contactId),
    ]);
    setDeals(d);
    setFollowUps(f);
  }, [workspaceId, contactId]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <>
      <div className="rounded-card border border-border bg-card p-4">
        <h2 className="mb-2 text-sm font-semibold">Cơ hội ({deals.length})</h2>
        {deals.length === 0 ? (
          <p className="text-xs text-muted-foreground">Chưa có cơ hội nào.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {deals.map((d) => (
              <li key={d.id}>
                <button
                  type="button"
                  data-test={`contact-deal-${d.id}`}
                  onClick={() => navigate(`/deals/${d.id}`)}
                  className="flex w-full items-center justify-between rounded-ui border border-border p-2 text-left hover:bg-hover"
                >
                  <span className="truncate font-medium">{d.title}</span>
                  <span className="ml-2 shrink-0 text-xs font-semibold text-primary tabular-nums">{formatVnd(d.value)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="rounded-card border border-border bg-card p-4">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-sm font-semibold">Nhắc gọi lại ({followUps.length})</h2>
          <Button type="button" size="sm" variant="outline" data-test="contact-add-followup" onClick={() => setFollowUpOpen(true)}>
            + Nhắc việc
          </Button>
        </div>
        {followUps.length === 0 ? (
          <p className="text-xs text-muted-foreground">Chưa có nhắc việc nào.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {followUps.map((f) => (
              <li key={f.id} className="flex items-center justify-between gap-2 rounded-ui border border-border p-2">
                <button
                  type="button"
                  data-test={`contact-followup-toggle-${f.id}`}
                  onClick={() => void updateFollowUp(workspaceId, f.id, { done: !f.doneAt }).then(() => load())}
                  className={`text-left text-xs ${f.doneAt ? 'line-through text-muted-foreground' : 'font-medium text-foreground'}`}
                >
                  {f.title}
                </button>
                <span className="shrink-0 text-[11px] text-muted-foreground">{formatVietnamDate(f.dueDate)}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      {followUpOpen ? (
        <FollowUpSheet
          key={`fu-${contactId}`}
          open={followUpOpen}
          onOpenChange={setFollowUpOpen}
          workspaceId={workspaceId}
          role={role}
          currentUserId={currentUserId}
          members={members}
          defaultContactId={contactId}
          onSaved={() => void load()}
        />
      ) : null}
    </>
  );
}

function CrmWorkspaceApp() {
  const { user, signOut } = useAuth();
  const { path } = useRoute();
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeWsId, setActiveWsId] = useState<number>(0);
  const [members, setMembers] = useState<Member[]>([]);
  const [badgeCount, setBadgeCount] = useState(0);
  const [settingsOpen, setSettingsOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loadingWs, setLoadingWs] = useState(true);

  const loadWorkspaces = useCallback(async () => {
    setLoadingWs(true);
    try {
      let list = await listWorkspaces();
      if (list.length === 0) {
        const created = await createWorkspace({ name: 'Nhóm bán hàng', color: 'teal' });
        list = [created];
      }
      setWorkspaces(list);
      setActiveWsId((prev) => (prev && list.some((w) => w.id === prev) ? prev : list[0].id));
    } finally {
      setLoadingWs(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspaces();
  }, [loadWorkspaces]);

  const activeWs = workspaces.find((w) => w.id === activeWsId) ?? workspaces[0] ?? null;

  const loadWorkspaceMeta = useCallback(async () => {
    if (!activeWs) return;
    const [mems, fu] = await Promise.all([
      listMembers(activeWs.id),
      listFollowUps(activeWs.id, 'today'),
    ]);
    setMembers(mems);
    setBadgeCount(getSidebarBadgeCount(fu.counts));
  }, [activeWs]);

  useEffect(() => {
    void loadWorkspaceMeta();
  }, [loadWorkspaceMeta]);

  if (loadingWs || !activeWs || !user) {
    return <div className="flex min-h-screen items-center justify-center bg-page text-sm text-muted-foreground">Đang tải không gian làm việc…</div>;
  }

  const go = (to: string) => {
    setMobileOpen(false);
    navigate(to);
  };

  const renderScreen = () => {
    if (path === '/') {
      return <OverviewScreen workspaceId={activeWs.id} currentUserId={user.id} role={activeWs.role} members={members} />;
    }
    if (path === '/deals') {
      return <DealsBoardScreen workspaceId={activeWs.id} currentUserId={user.id} role={activeWs.role} members={members} />;
    }
    if (path.startsWith('/deals/')) {
      const id = Number(path.slice('/deals/'.length));
      if (Number.isInteger(id) && id > 0) {
        return <DealDetailScreen workspaceId={activeWs.id} dealId={id} currentUserId={user.id} role={activeWs.role} members={members} />;
      }
    }
    if (path === '/contacts') {
      return <ContactsScreen workspaceId={activeWs.id} currentUserId={user.id} role={activeWs.role} members={members} />;
    }
    if (path.startsWith('/contacts/')) {
      const id = Number(path.slice('/contacts/'.length));
      if (Number.isInteger(id) && id > 0) {
        return (
          <ContactDetailScreen
            workspaceId={activeWs.id}
            contactId={id}
            currentUserId={user.id}
            role={activeWs.role}
            members={members}
            extraSidebar={
              <ContactRelatedSidebar
                workspaceId={activeWs.id}
                contactId={id}
                currentUserId={user.id}
                role={activeWs.role}
                members={members}
              />
            }
          />
        );
      }
    }
    if (path === '/follow-ups') {
      return (
        <FollowUpsScreen
          workspaceId={activeWs.id}
          currentUserId={user.id}
          role={activeWs.role}
          members={members}
          onCountsChanged={(c) => setBadgeCount(getSidebarBadgeCount(c))}
        />
      );
    }
    if (path === '/settings/pipeline') {
      return <PipelineSettingsScreen workspaceId={activeWs.id} role={activeWs.role} />;
    }
    if (path.startsWith('/teams/')) {
      const id = Number(path.slice('/teams/'.length));
      return <TeamScreen workspaceId={Number.isInteger(id) && id > 0 ? id : activeWs.id} />;
    }
    if (path === '/account') {
      return <AccountScreen />;
    }
    return <OverviewScreen workspaceId={activeWs.id} currentUserId={user.id} role={activeWs.role} members={members} />;
  };

  const navBtn = (target: string, label: string, icon: React.ReactNode, badge?: number, testId?: string) => {
    const active = target === '/' ? path === '/' : path === target || path.startsWith(`${target}/`);
    return (
      <button
        type="button"
        data-test={testId}
        onClick={() => go(target)}
        className={`flex w-full items-center gap-2.5 rounded-ui px-3 py-2 text-left text-sm transition ${
          active ? 'bg-primary text-on-primary font-medium' : 'text-foreground hover:bg-hover'
        }`}
      >
        {icon}
        <span className="flex-1 truncate">{label}</span>
        {badge && badge > 0 ? (
          <span className={`rounded-full px-1.5 py-0.5 text-[11px] font-semibold ${active ? 'bg-panel/20 text-on-primary' : 'bg-destructive text-on-primary'}`}>
            {badge}
          </span>
        ) : null}
      </button>
    );
  };

  const sidebarBody = (
    <div className="flex h-full flex-col bg-sidebar p-3">
      <div className="mb-4 flex items-center justify-between px-2 pt-1">
        <span className="text-base font-bold text-foreground">{appName}</span>
        <button
          type="button"
          aria-label="Đóng menu"
          data-test="sidebar-close"
          onClick={() => setMobileOpen(false)}
          className="rounded-ui p-1 text-muted-foreground md:hidden"
        >
          <X className="size-5" />
        </button>
      </div>

      {workspaces.length > 1 ? (
        <select
          aria-label="Chọn nhóm làm việc"
          data-test="workspace-select"
          value={activeWs.id}
          onChange={(e) => setActiveWsId(Number(e.target.value))}
          className="mb-4 h-9 w-full rounded-ui border border-border bg-field px-2.5 text-sm"
        >
          {workspaces.map((w) => (
            <option key={w.id} value={w.id}>
              {w.name}
            </option>
          ))}
        </select>
      ) : (
        <div className="mb-4 rounded-ui border border-border bg-card px-3 py-2 text-xs font-medium text-foreground">
          {activeWs.name}
        </div>
      )}

      <nav className="flex-1 space-y-1">
        <div className="px-2 pb-1 text-xs font-medium text-muted-foreground">Bán hàng</div>
        {navBtn('/', 'Tổng quan', <LayoutDashboard className="size-4" />, undefined, 'nav-overview')}
        {navBtn('/deals', 'Cơ hội', <Kanban className="size-4" />, undefined, 'nav-deals')}
        {navBtn('/contacts', 'Khách hàng', <Users className="size-4" />, undefined, 'nav-contacts')}
        {navBtn('/follow-ups', 'Nhắc việc', <Bell className="size-4" />, badgeCount, 'nav-follow-ups')}

        <div className="pt-3">
          <button
            type="button"
            data-test="nav-settings-toggle"
            onClick={() => setSettingsOpen((v) => !v)}
            className="flex w-full items-center justify-between rounded-ui px-2 py-1.5 text-xs font-medium text-muted-foreground hover:bg-hover"
          >
            <span className="flex items-center gap-1.5">
              <Settings className="size-3.5" />
              Thiết lập
            </span>
            <ChevronDown className={`size-3.5 transition ${settingsOpen ? '' : '-rotate-90'}`} />
          </button>
          {settingsOpen ? (
            <div className="mt-1 space-y-1 pl-1">
              {activeWs.role !== 'member'
                ? navBtn('/settings/pipeline', 'Giai đoạn & nhãn', <SlidersHorizontal className="size-4" />, undefined, 'nav-pipeline')
                : null}
              {navBtn(`/teams/${activeWs.id}`, 'Nhóm', <UsersRound className="size-4" />, undefined, 'nav-team')}
              {navBtn('/account', 'Hồ sơ', <UserCog className="size-4" />, undefined, 'nav-account')}
            </div>
          ) : null}
        </div>
      </nav>

      <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
        <Button type="button" variant="ghost" size="sm" data-test="sidebar-logout" onClick={() => void signOut()}>
          <LogOut className="size-4" />
          Đăng xuất
        </Button>
        <ModeToggle />
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-page text-foreground">
      <aside className="hidden w-60 shrink-0 border-r border-border md:block">{sidebarBody}</aside>
      {mobileOpen ? (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div className="w-64 border-r border-border bg-sidebar">{sidebarBody}</div>
          <button
            type="button"
            aria-label="Đóng nền"
            data-test="sidebar-backdrop"
            className="flex-1 bg-overlay"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col overflow-x-hidden">
        <header className="flex h-12 items-center justify-between border-b border-border bg-card px-4 md:hidden">
          <button type="button" aria-label="Mở menu" data-test="sidebar-open" onClick={() => setMobileOpen(true)}>
            <Menu className="size-5" />
          </button>
          <span className="font-semibold">{appName}</span>
          <ModeToggle />
        </header>
        <main data-test="app-main" className="mx-auto w-full min-w-0 max-w-[1280px] flex-1 overflow-x-hidden p-4 sm:p-6">
          {renderScreen()}
        </main>
      </div>
      <Toaster />
    </div>
  );
}

export default function App() {
  return (
    <AuthGate>
      <CrmWorkspaceApp />
    </AuthGate>
  );
}
