import { useEffect, useId, useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { toast } from 'sonner';
import { Bell, FileText, ListChecks, LogOut, Plus, Search } from 'lucide-react';
import { searchQuerySchema } from 'backend/contract';
import ErrorText from '../components/ErrorText';
import Avatar from '../components/Avatar';
import TeamSwatch from '../components/TeamSwatch';
import { appName } from '../app-config';
import { fieldErrors, focusField } from '../helpers/form-errors';
import { cn } from '../lib/utils';
import { matchTeamPath, navigate, useRoute } from '../router';
import { useAuth } from '../../modules/auth/auth-context';
import type { SidebarData } from './use-sidebar-data';

const ITEM_CLASS =
  'flex h-10 w-full items-center gap-3 rounded-ui px-3 text-left text-sm font-medium text-foreground no-underline outline-none transition-[background-color,color] hover:bg-hover focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-line aria-[current=page]:bg-hover';

function Badge({ count, testId }: { count: number; testId?: string }) {
  if (count <= 0) return null;
  return <span data-test={testId} className="inline-grid h-5 min-w-5 place-items-center rounded-sm bg-hover px-2 text-xs leading-4 font-medium tabular-nums group-aria-[current=page]:bg-surface">{count}</span>;
}

type NavLinkItemProps = { testId: string; href: string; active: boolean; label: string; icon: ReactNode; count?: number; onNavigate: () => void };

function NavLinkItem({ testId, href, active, label, icon, count = 0, onNavigate }: NavLinkItemProps) {
  const unreadHint = count > 0 ? `${label}, ${count}` : label;
  return (
    <a data-test={testId} href={href} aria-current={active ? 'page' : undefined} aria-label={unreadHint} title={label} className={cn(ITEM_CLASS, 'group')} onClick={onNavigate}>
      <span className="text-muted-foreground transition-colors group-aria-[current=page]:text-foreground [&_svg]:size-4" aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <Badge count={count} testId={`${testId}-count`} />
    </a>
  );
}

type SidebarContentProps = {
  data: SidebarData;
  onQuickAdd: () => void;
  onCreateTeam: () => void;
  // Called after any navigation so the phone drawer can close.
  onNavigate: () => void;
};

// Everything inside the side bar: search, menu, managed teams, account block. Used by the desktop panel and the phone drawer.
export default function SidebarContent({ data, onQuickAdd, onCreateTeam, onNavigate }: SidebarContentProps) {
  const { path, query } = useRoute();
  const { user, signOut } = useAuth();
  const [signingOut, setSigningOut] = useState(false);
  const [searchError, setSearchError] = useState<string>();
  const searchErrorId = useId();
  const activeTeamId = matchTeamPath(path);
  const searchTerm = path === '/search' ? (query.get('q') ?? '') : '';

  useEffect(() => setSearchError(undefined), [path, searchTerm]);

  function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = fieldErrors(searchQuerySchema, { q: new FormData(event.currentTarget).get('q') ?? '' });
    if (!result.success) {
      setSearchError(result.errors.q);
      focusField(result.firstField, { q: 'sidebar-search' }, event.currentTarget);
      return;
    }
    setSearchError(undefined);
    if (!result.data.q) return;
    navigate('/search', result.data);
    onNavigate();
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } catch {
      toast.error('Không đăng xuất được. Hãy thử lại.');
      setSigningOut(false);
    }
  }

  return (
    <div className="flex h-full min-h-0 flex-col overflow-x-clip overflow-y-auto p-4">
      <div className="mb-2 flex h-10 items-center">
        <span className="text-xl leading-7 font-semibold">{appName}</span>
      </div>
      <form onSubmit={handleSearch} noValidate data-test="sidebar-search-form" role="search" className="flex h-10 items-center gap-2 rounded-ui border border-transparent px-3 text-muted-foreground focus-within:border-border focus-within:bg-surface">
        <Search className="size-4 shrink-0" aria-hidden="true" />
        <input
          key={searchTerm}
          name="q"
          data-test="sidebar-search"
          type="search"
          defaultValue={searchTerm}
          placeholder="Tìm việc"
          aria-label="Tìm việc"
          aria-describedby={searchError ? searchErrorId : undefined}
          aria-invalid={Boolean(searchError) || undefined}
          onChange={() => setSearchError(undefined)}
          autoComplete="off"
          className="h-full min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
        />
      </form>
      {searchError && <ErrorText id={searchErrorId} testId="sidebar-search-error" variant="field">{searchError}</ErrorText>}

      <nav aria-label="Menu chính" className="mt-4 flex flex-col gap-1">
        {data.teamCount > 0 && (
          <button
            type="button"
            data-test="sidebar-create-task"
            onClick={() => {
              onQuickAdd();
              onNavigate();
            }}
            className="mb-2 flex h-10 w-full items-center gap-3 rounded-ui bg-primary px-3 text-left text-sm font-semibold text-primary-foreground outline-none transition-colors hover:bg-primary/90 focus-visible:ring-[3px] focus-visible:ring-ring/50 active:bg-primary/80"
          >
            <Plus className="size-4" aria-hidden="true" />
            Tạo việc
          </button>
        )}
        <NavLinkItem testId="sidebar-my-tasks" href="#/" active={path === '/'} label="Việc của tôi" icon={<ListChecks />} count={data.openTaskCount} onNavigate={onNavigate} />
        <NavLinkItem testId="sidebar-notes" href="#/notes" active={path === '/notes'} label="Ghi chú" icon={<FileText />} onNavigate={onNavigate} />
        <NavLinkItem testId="sidebar-notifications" href="#/notifications" active={path === '/notifications'} label="Thông báo" icon={<Bell />} count={data.unreadCount} onNavigate={onNavigate} />

        <p className="mt-6 mb-1 px-3 text-xs leading-4 font-semibold text-muted-foreground">Quản lý nhóm</p>
        {data.managedTeams.length === 0 && <p data-test="sidebar-teams-empty" className="px-3 pb-2 text-sm text-muted-foreground">Chưa có nhóm.</p>}
        {data.managedTeams.map((team) => (
          <a
            key={team.id}
            data-test="sidebar-team"
            data-id={team.id}
            href={`#/teams/${team.id}`}
            aria-current={activeTeamId === team.id ? 'page' : undefined}
            title={team.name}
            className={cn(ITEM_CLASS, 'group')}
            onClick={onNavigate}
          >
            <TeamSwatch color={team.color} />
            <span className="min-w-0 flex-1 truncate">{team.name}</span>
            <Badge testId="sidebar-team-count" count={team.openTaskCount} />
          </a>
        ))}
        <button
          type="button"
          data-test="sidebar-create-team"
          onClick={() => {
            onCreateTeam();
            onNavigate();
          }}
          className={cn(ITEM_CLASS, 'text-muted-foreground')}
        >
          <Plus className="size-4" aria-hidden="true" />
          Tạo nhóm
        </button>
      </nav>

      <div className="mt-auto flex flex-col gap-1 pt-6">
        <a
          data-test="sidebar-account"
          href="#/account"
          aria-current={path === '/account' ? 'page' : undefined}
          aria-label={`Tài khoản: ${user.displayName}`}
          title="Tài khoản"
          className={cn(ITEM_CLASS, 'h-14')}
          onClick={onNavigate}
        >
          <Avatar user={user} />
          <span className="flex min-w-0 flex-col">
            <span className="truncate font-semibold">{user.displayName}</span>
            <span className="truncate text-xs leading-4 font-normal text-muted-foreground">@{user.username}</span>
          </span>
        </a>
        <button data-test="sidebar-sign-out" type="button" disabled={signingOut} onClick={handleSignOut} className={cn(ITEM_CLASS, 'disabled:cursor-not-allowed disabled:text-muted-foreground')}>
          <LogOut className="size-4 text-muted-foreground" aria-hidden="true" />
          {signingOut ? 'Đang đăng xuất…' : 'Đăng xuất'}
        </button>
      </div>
    </div>
  );
}
