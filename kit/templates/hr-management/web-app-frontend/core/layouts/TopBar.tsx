import { useEffect, useState } from 'react';
import { Bell, ChevronDown, LogOut, Mail, Menu, Moon, Search, Sun } from 'lucide-react';
import { hrApi, type ActivityItem } from '../api/hr';
import { Button } from '../components/ui/button';
import { Popover, PopoverContent, PopoverAnchor, PopoverTrigger } from '../components/ui/popover';
import { InitialsAvatar } from '../components/TintChip';
import { useAuth } from '../../modules/auth/index';
import { isRecruiterOrAdmin, ROLE_LABELS, type Role } from '../hr-roles';
import { navigate } from '../router';
import { getMode, setMode, type Mode } from '../theme-mode';
import { formatVnDate, formatVnTime } from '../../modules/recruiting/hr-format';

type TopBarProps = {
  workspaceId: number;
  role: Role;
  onOpenDrawer: () => void;
};

export default function TopBar({ workspaceId, role, onOpenDrawer }: TopBarProps) {
  const { user, signOut } = useAuth();
  const [mode, setModeState] = useState<Mode>(() => getMode());
  const toggle = () => {
    const next: Mode = mode === 'dark' ? 'light' : 'dark';
    setMode(next);
    setModeState(next);
  };
  const [q, setQ] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [results, setResults] = useState<{
    candidates: { id: number; name: string; sub: string | null }[];
    employees: { id: number; name: string; sub: string | null }[];
    jobs: { id: number; name: string; sub: string | null }[];
  }>({ candidates: [], employees: [], jobs: [] });

  const [bellOpen, setBellOpen] = useState(false);
  const [activities, setActivities] = useState<ActivityItem[]>([]);
  const [hasNew, setHasNew] = useState(false);

  useEffect(() => {
    const trimmed = q.trim();
    if ([...trimmed].length < 2) {
      setResults({ candidates: [], employees: [], jobs: [] });
      setSearchOpen(false);
      return;
    }
    const timer = window.setTimeout(async () => {
      try {
        const res = await hrApi.quickSearch(workspaceId, trimmed);
        setResults(res);
        setSearchOpen(true);
      } catch {
        // ignore search errors
      }
    }, 200);
    return () => window.clearTimeout(timer);
  }, [q, workspaceId]);

  useEffect(() => {
    let active = true;
    hrApi
      .listRecentActivities(workspaceId)
      .then((res) => {
        if (!active) return;
        setActivities(res.items);
        const lastSeen = localStorage.getItem(`hr_last_bell_${workspaceId}`) ?? '';
        const latest = res.items[0]?.createdAt ?? '';
        setHasNew(Boolean(latest && latest > lastSeen));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [workspaceId]);

  function handleBellOpen(open: boolean) {
    setBellOpen(open);
    if (open && activities[0]?.createdAt) {
      localStorage.setItem(`hr_last_bell_${workspaceId}`, activities[0].createdAt);
      setHasNew(false);
    }
  }

  function openFirstResult() {
    if (results.candidates[0]) {
      setSearchOpen(false);
      navigate(`/candidates/${results.candidates[0].id}`);
    } else if (results.employees[0]) {
      setSearchOpen(false);
      navigate(`/people/${results.employees[0].id}`);
    } else if (results.jobs[0]) {
      setSearchOpen(false);
      navigate(`/jobs/${results.jobs[0].id}`);
    }
  }

  async function handleSignOut() {
    await signOut();
  }

  const hasAnySearch = results.candidates.length > 0 || results.employees.length > 0 || results.jobs.length > 0;

  return (
    <header className="sticky top-0 z-20 flex h-[72px] shrink-0 items-center justify-between gap-4 border-b border-border bg-surface px-4 md:px-8">
      <div className="flex flex-1 items-center gap-3">
        <Button
          data-test="app-open-menu"
          variant="ghost"
          size="icon"
          className="md:hidden"
          aria-label="Mở menu"
          onClick={onOpenDrawer}
        >
          <Menu className="size-5" aria-hidden="true" />
        </Button>

        <Popover open={searchOpen} onOpenChange={setSearchOpen}>
          <PopoverAnchor asChild>
            <div className="relative w-full max-w-[560px]">
              <input
                data-test="topbar-search"
                type="search"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') openFirstResult();
                  if (e.key === 'Escape') setSearchOpen(false);
                }}
                placeholder="Tìm ứng viên, nhân sự, tin tuyển dụng"
                className="h-11 w-full rounded-[var(--radius-ui)] border border-border bg-page pr-10 pl-3.5 text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-[var(--color-focus)]"
              />
              <Search className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            </div>
          </PopoverAnchor>
          <PopoverContent align="start" className="w-[min(560px,90vw)] p-2">
            {!hasAnySearch ? (
              <p className="p-3 text-sm text-muted-foreground">Không tìm thấy kết quả phù hợp.</p>
            ) : (
              <div className="space-y-2">
                {results.candidates.length > 0 && (
                  <div>
                    <p className="px-2 py-1 text-xs font-medium text-muted-foreground">Ứng viên</p>
                    {results.candidates.map((c) => (
                      <button data-test="top-bar-c-sub"
                        key={`c-${c.id}`}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/candidates/${c.id}`);
                        }}
                        className="flex w-full items-center justify-between rounded-[var(--radius-ui)] px-2.5 py-1.5 text-left text-sm hover:bg-hover"
                      >
                        <span className="font-medium">{c.name}</span>
                        {c.sub && <span className="text-xs text-muted-foreground">{c.sub}</span>}
                      </button>
                    ))}
                  </div>
                )}
                {results.employees.length > 0 && (
                  <div>
                    <p className="px-2 py-1 text-xs font-medium text-muted-foreground">Nhân sự</p>
                    {results.employees.map((e) => (
                      <button data-test="top-bar-e-sub"
                        key={`e-${e.id}`}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/people/${e.id}`);
                        }}
                        className="flex w-full items-center justify-between rounded-[var(--radius-ui)] px-2.5 py-1.5 text-left text-sm hover:bg-hover"
                      >
                        <span className="font-medium">{e.name}</span>
                        {e.sub && <span className="text-xs text-muted-foreground">{e.sub}</span>}
                      </button>
                    ))}
                  </div>
                )}
                {results.jobs.length > 0 && (
                  <div>
                    <p className="px-2 py-1 text-xs font-medium text-muted-foreground">Tin tuyển dụng</p>
                    {results.jobs.map((j) => (
                      <button data-test="top-bar-j-sub"
                        key={`j-${j.id}`}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/jobs/${j.id}`);
                        }}
                        className="flex w-full items-center justify-between rounded-[var(--radius-ui)] px-2.5 py-1.5 text-left text-sm hover:bg-hover"
                      >
                        <span className="font-medium">{j.name}</span>
                        {j.sub && <span className="text-xs text-muted-foreground">{j.sub}</span>}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </PopoverContent>
        </Popover>
      </div>

      <div className="flex items-center gap-2">
        {isRecruiterOrAdmin(role) && (
          <Button
            data-test="topbar-email-templates"
            variant="ghost"
            size="icon"
            aria-label="Mẫu email"
            onClick={() => navigate('/settings/email-templates')}
          >
            <Mail className="size-5" aria-hidden="true" />
          </Button>
        )}

        <Popover open={bellOpen} onOpenChange={handleBellOpen}>
          <PopoverTrigger asChild>
            <Button data-test="topbar-bell" variant="ghost" size="icon" aria-label="Hoạt động gần đây" className="relative">
              <Bell className="size-5" aria-hidden="true" />
              {hasNew && <span className="absolute top-2 right-2 size-2 rounded-full bg-[var(--color-primary)]" />}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-80 p-2">
            <p className="px-2 py-1.5 text-sm font-semibold">Hoạt động gần đây</p>
            {activities.length === 0 ? (
              <p className="px-2 py-3 text-sm text-muted-foreground">Chưa có hoạt động nào.</p>
            ) : (
              <div className="max-h-80 space-y-1 overflow-y-auto">
                {activities.map((a) => (
                  <button data-test="top-bar-bell-open"
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setBellOpen(false);
                      navigate(`/candidates/${a.candidateId}`);
                    }}
                    className="block w-full rounded-[var(--radius-ui)] px-2.5 py-2 text-left hover:bg-hover"
                  >
                    <p className="text-sm font-medium">{a.candidateName ?? 'Ứng viên'}</p>
                    <p className="line-clamp-2 text-xs text-muted-foreground">{a.content}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">
                      {formatVnDate(a.createdAt)} {formatVnTime(a.createdAt)}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </PopoverContent>
        </Popover>

        <Popover>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-test="topbar-user-menu"
              className="flex items-center gap-2 rounded-[var(--radius-ui)] px-2 py-1.5 hover:bg-hover"
            >
              <InitialsAvatar name={user?.displayName ?? 'ND'} size="sm" />
              <span className="hidden text-sm font-medium md:inline">{user?.displayName}</span>
              <ChevronDown className="size-4 text-muted-foreground" aria-hidden="true" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" className="w-60 p-2">
            <div className="border-b border-border px-2.5 py-2">
              <p className="text-sm font-semibold">{user?.displayName}</p>
              <p className="text-xs text-muted-foreground">{ROLE_LABELS[role]}</p>
            </div>
            <div className="mt-1 space-y-1">
              <button data-test="top-bar-toggle"
                type="button"
                onClick={toggle}
                className="flex w-full items-center gap-2 rounded-[var(--radius-ui)] px-2.5 py-2 text-sm hover:bg-hover"
              >
                {mode === 'dark' ? <Sun className="size-4" aria-hidden="true" /> : <Moon className="size-4" aria-hidden="true" />}
                <span>{mode === 'dark' ? 'Giao diện sáng' : 'Giao diện tối'}</span>
              </button>
              <button data-test="top-bar-tai-khoan-ca-nhan"
                type="button"
                onClick={() => navigate('/account')}
                className="flex w-full items-center gap-2 rounded-[var(--radius-ui)] px-2.5 py-2 text-sm hover:bg-hover"
              >
                <span>Tài khoản cá nhân</span>
              </button>
              <button data-test="top-bar-dang-xuat"
                type="button"
                onClick={handleSignOut}
                className="flex w-full items-center gap-2 rounded-[var(--radius-ui)] px-2.5 py-2 text-sm text-destructive hover:bg-hover"
              >
                <LogOut className="size-4" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </header>
  );
}
