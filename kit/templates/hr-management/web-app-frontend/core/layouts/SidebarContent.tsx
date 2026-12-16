import { useEffect, useState } from 'react';
import {
  BriefcaseBusiness,
  CalendarDays,
  ChevronDown,
  Kanban,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Users,
  UsersRound,
} from 'lucide-react';
import { appName } from '../app-config';
import type { Workspace } from '../api/types';
import { Popover, PopoverContent, PopoverTrigger } from '../components/ui/popover';
import { navigate, useRoute } from '../router';
import { useAuth } from '../../modules/auth/index';
import { isRecruiterOrAdmin, type Role } from '../hr-roles';
import { cn } from '../lib/utils';

type SidebarProps = {
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  onSelectWorkspace: (ws: Workspace) => void;
  onCreateWorkspace: () => void;
  onNavigate?: () => void;
};

export default function SidebarContent({
  workspaces,
  activeWorkspace,
  onSelectWorkspace,
  onCreateWorkspace,
  onNavigate,
}: SidebarProps) {
  const { path } = useRoute();
  const { signOut } = useAuth();
  const [switcherOpen, setSwitcherOpen] = useState(false);
  const role = activeWorkspace.role as Role;

  useEffect(() => {
    setSwitcherOpen(false);
  }, [path]);

  function go(to: string) {
    navigate(to);
    onNavigate?.();
  }

  function isActive(target: string): boolean {
    if (target === '/') return path === '/';
    if (target === '/pipeline') return path.startsWith('/pipeline') || path.startsWith('/candidates');
    return path.startsWith(target);
  }

  async function handleSignOut() {
    await signOut();
  }

  const navLinkClass = (active: boolean) =>
    cn(
      'relative flex h-11 items-center gap-3 px-4 text-[15px] transition-colors',
      active ? 'font-medium text-[var(--color-primary)]' : 'font-normal text-foreground hover:bg-hover',
    );

  return (
    <div className="flex h-full flex-col bg-sidebar">
      <div className="border-b border-border p-4">
        <div className="flex items-center gap-2.5">
          <UsersRound className="size-7 text-[var(--color-primary)]" aria-hidden="true" />
          <span className="text-xl font-semibold">{appName}</span>
        </div>
        <Popover open={switcherOpen} onOpenChange={setSwitcherOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-test="workspace-switcher"
              className="mt-2 flex w-full items-center justify-between rounded-[var(--radius-ui)] px-2 py-1.5 text-left text-sm text-muted-foreground hover:bg-hover hover:text-foreground"
            >
              <span className="truncate">{activeWorkspace.name}</span>
              <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="start" className="w-60 p-1.5">
            {workspaces.map((ws) => (
              <button data-test="sidebar-switcher-open"
                key={ws.id}
                type="button"
                onClick={() => {
                  onSelectWorkspace(ws);
                  setSwitcherOpen(false);
                }}
                className={cn(
                  'flex w-full items-center justify-between rounded-[var(--radius-ui)] px-2.5 py-2 text-left text-sm hover:bg-hover',
                  ws.id === activeWorkspace.id && 'bg-hover font-medium text-[var(--color-primary)]',
                )}
              >
                <span className="truncate">{ws.name}</span>
              </button>
            ))}
            <button data-test="sidebar-tao-doanh-nghiep-moi"
              type="button"
              onClick={() => {
                setSwitcherOpen(false);
                onCreateWorkspace();
              }}
              className="mt-1 flex w-full items-center gap-2 border-t border-border px-2.5 pt-2 pb-1.5 text-sm font-medium text-[var(--color-primary)] hover:bg-hover"
            >
              <Plus className="size-4" aria-hidden="true" />
              <span>Tạo doanh nghiệp mới</span>
            </button>
          </PopoverContent>
        </Popover>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto py-3" aria-label="Điều hướng chính">
        <button type="button" data-test="nav-dashboard" onClick={() => go('/')} className={cn('w-full text-left', navLinkClass(isActive('/')))}>
          {isActive('/') && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-[var(--color-primary)]" />}
          <LayoutDashboard className="size-5 shrink-0" aria-hidden="true" />
          <span>Tổng quan</span>
        </button>

        <div className="pt-3">
          <p className="px-4 pb-1 text-xs font-medium text-muted-foreground">Tuyển dụng</p>
          <button type="button" data-test="nav-jobs" onClick={() => go('/jobs')} className={cn('w-full text-left', navLinkClass(isActive('/jobs')))}>
            {isActive('/jobs') && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-[var(--color-primary)]" />}
            <BriefcaseBusiness className="size-5 shrink-0" aria-hidden="true" />
            <span>Tin tuyển dụng</span>
          </button>
          <button type="button" data-test="nav-pipeline" onClick={() => go('/pipeline')} className={cn('w-full text-left', navLinkClass(isActive('/pipeline')))}>
            {isActive('/pipeline') && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-[var(--color-primary)]" />}
            <Kanban className="size-5 shrink-0" aria-hidden="true" />
            <span>Theo dõi ứng viên</span>
          </button>
          <button type="button" data-test="nav-interviews" onClick={() => go('/interviews')} className={cn('w-full text-left', navLinkClass(isActive('/interviews')))}>
            {isActive('/interviews') && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-[var(--color-primary)]" />}
            <CalendarDays className="size-5 shrink-0" aria-hidden="true" />
            <span>Lịch phỏng vấn</span>
          </button>
        </div>

        {isRecruiterOrAdmin(role) && (
          <div className="pt-3">
            <p className="px-4 pb-1 text-xs font-medium text-muted-foreground">Nhân sự</p>
            <button type="button" data-test="nav-people" onClick={() => go('/people')} className={cn('w-full text-left', navLinkClass(isActive('/people')))}>
              {isActive('/people') && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-[var(--color-primary)]" />}
              <Users className="size-5 shrink-0" aria-hidden="true" />
              <span>Nhân sự</span>
            </button>
          </div>
        )}
      </nav>

      <div className="border-t border-border py-2">
        {isRecruiterOrAdmin(role) && (
          <button type="button" data-test="nav-settings" onClick={() => go('/settings')} className={cn('w-full text-left', navLinkClass(isActive('/settings')))}>
            {isActive('/settings') && <span className="absolute inset-y-2 left-0 w-[3px] rounded-r bg-[var(--color-primary)]" />}
            <Settings className="size-5 shrink-0" aria-hidden="true" />
            <span>Cài đặt</span>
          </button>
        )}
        <button type="button" data-test="nav-logout" onClick={handleSignOut} className={cn('w-full text-left', navLinkClass(false))}>
          <LogOut className="size-5 shrink-0" aria-hidden="true" />
          <span>Đăng xuất</span>
        </button>
      </div>
    </div>
  );
}
