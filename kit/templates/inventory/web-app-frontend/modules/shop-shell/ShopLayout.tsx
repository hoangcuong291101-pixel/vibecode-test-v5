import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  ChevronDown,
  LogOut,
  Menu,
  Package,
  PanelLeft,
  Settings,
  ShoppingCart,
  UserRound,
  X,
} from 'lucide-react';
import { NAV_ITEMS } from './nav';
import ShopSwitcher from './ShopSwitcher';
import { useAuth } from '../auth/index';
import { useWorkspace } from '../../core/workspace/WorkspaceGate';
import { roleLabel } from '../../core/workspace/roles';
import { navigate, useRoute } from '../../core/router';
import { appName } from '../../core/app-config';
import ModeToggle from '../../core/components/ModeToggle';
import LetterAvatar from '../../core/components/LetterAvatar';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '../../core/components/ui/dropdown-menu';

const COLLAPSED_KEY = 'inventory_sidebar_collapsed';

type AppLayoutProps = {
  children: ReactNode;
  topSearch?: ReactNode;
  topBell?: ReactNode;
  badges?: { lowStock?: number; draftCounts?: number };
};

export default function AppLayout({ children, topSearch, topBell, badges }: AppLayoutProps) {
  const { user, signOut } = useAuth();
  const { current } = useWorkspace();
  const { path } = useRoute();
  const [collapsed, setCollapsed] = useState(() => localStorage.getItem(COLLAPSED_KEY) === '1');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    'sales-group': true,
    'stock-group': true,
    'catalog-group': true,
  });

  useEffect(() => {
    localStorage.setItem(COLLAPSED_KEY, collapsed ? '1' : '0');
  }, [collapsed]);

  useEffect(() => {
    setMobileOpen(false);
  }, [path]);

  const role = current?.role ?? 'member';
  const visibleItems = NAV_ITEMS.filter((item) => !item.ownerOnly || role === 'owner');

  function isActive(to: string): boolean {
    if (to === '/') return path === '/';
    return path === to || (to !== '/sales' && to !== '/stock' && path.startsWith(to + '/'));
  }

  function renderNavContent(isMobile = false) {
    const isCollapsed = !isMobile && collapsed;
    return (
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-border px-4">
          <a data-test="shop-layout-action-1" href="#/" className="flex items-center gap-2.5 overflow-hidden">
            <span className="grid size-8 shrink-0 place-items-center rounded-[var(--radius-ui)] bg-[var(--primary-bg)] text-on-primary">
              <Package className="size-4" aria-hidden="true" />
            </span>
            {!isCollapsed && <span className="truncate text-lg font-semibold text-foreground">{appName}</span>}
          </a>
          {isMobile && (
            <button data-test="shop-layout-action-2"
              type="button"
              aria-label="Đóng menu"
              onClick={() => setMobileOpen(false)}
              className="rounded-[var(--radius-ui)] p-1.5 text-muted-foreground hover:bg-[var(--color-hover)]"
            >
              <X className="size-5" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="px-3 pt-3 pb-2">
          <ShopSwitcher collapsed={isCollapsed} />
        </div>

        <nav aria-label="Menu chính" className="flex-1 space-y-1 overflow-y-auto px-3 py-2">
          {visibleItems.map((item) => {
            if (item.to) {
              const active = isActive(item.to);
              const Icon = item.icon;
              return (
                <a data-test="shop-layout-action-1"
                  key={item.id}
                  href={`#${item.to}`}
                  title={isCollapsed ? item.label : undefined}
                  className={`flex h-11 items-center gap-3 rounded-[var(--radius-ui)] px-3 text-[15px] font-medium transition-colors ${
                    active
                      ? 'bg-[var(--primary-bg)] text-on-primary'
                      : 'text-foreground hover:bg-[var(--color-hover)]'
                  } ${isCollapsed ? 'justify-center px-0' : ''}`}
                >
                  <Icon className="size-5 shrink-0" aria-hidden="true" />
                  {!isCollapsed && <span className="truncate">{item.label}</span>}
                </a>
              );
            }

            const childrenList = item.children ?? [];
            const hasActiveChild = childrenList.some((c) => isActive(c.to));
            const isOpen = openGroups[item.id] || hasActiveChild;
            const GroupIcon = item.icon;

            if (isCollapsed) {
              return (
                <div key={item.id} className="space-y-1 pt-1">
                  {childrenList.map((child) => {
                    const active = isActive(child.to);
                    const CIcon = child.icon;
                    return (
                      <a data-test="shop-layout-action-2"
                        key={child.to}
                        href={`#${child.to}`}
                        title={child.label}
                        className={`flex h-10 items-center justify-center rounded-[var(--radius-ui)] transition-colors ${
                          active
                            ? 'bg-[var(--primary-bg)] text-on-primary'
                            : 'text-foreground hover:bg-[var(--color-hover)]'
                        }`}
                      >
                        <CIcon className="size-5 shrink-0" aria-hidden="true" />
                      </a>
                    );
                  })}
                </div>
              );
            }

            return (
              <div key={item.id} className="space-y-1">
                <button data-test="shop-layout-action-3"
                  type="button"
                  onClick={() => setOpenGroups((prev) => ({ ...prev, [item.id]: !isOpen }))}
                  className="flex h-11 w-full items-center justify-between rounded-[var(--radius-ui)] px-3 text-[15px] font-medium text-foreground transition-colors hover:bg-[var(--color-hover)]"
                >
                  <span className="flex items-center gap-3">
                    <GroupIcon className="size-5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </span>
                  <ChevronDown
                    className={`size-4 text-muted-foreground transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && (
                  <div className="space-y-1 pl-4">
                    {childrenList.map((child) => {
                      const active = isActive(child.to);
                      const CIcon = child.icon;
                      const badge = child.badgeKey ? badges?.[child.badgeKey] : undefined;
                      return (
                        <a data-test="shop-layout-action-4"
                          key={child.to}
                          href={`#${child.to}`}
                          className={`flex h-10 items-center justify-between rounded-[var(--radius-ui)] px-3 text-[15px] font-medium transition-colors ${
                            active
                              ? 'bg-[var(--primary-bg)] text-on-primary'
                              : 'text-foreground hover:bg-[var(--color-hover)]'
                          }`}
                        >
                          <span className="flex items-center gap-3 truncate">
                            <CIcon className="size-4 shrink-0" aria-hidden="true" />
                            <span className="truncate">{child.label}</span>
                          </span>
                          {badge !== undefined && badge > 0 && (
                            <span
                              className={`rounded-md px-1.5 py-0.5 text-xs font-medium tabular-nums ${
                                active
                                  ? 'bg-surface/20 text-on-primary'
                                  : 'bg-[var(--color-warning-soft)] text-[var(--color-warning)]'
                              }`}
                            >
                              {badge}
                            </span>
                          )}
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        <div className="space-y-1 border-t border-border p-3">
          <a data-test="shop-layout-action-5"
            href="#/settings"
            title={isCollapsed ? 'Cài đặt' : undefined}
            className={`flex h-10 items-center gap-3 rounded-[var(--radius-ui)] px-3 text-[15px] font-medium transition-colors ${
              path === '/settings'
                ? 'bg-[var(--primary-bg)] text-on-primary'
                : 'text-foreground hover:bg-[var(--color-hover)]'
            } ${isCollapsed ? 'justify-center px-0' : ''}`}
          >
            <Settings className="size-5 shrink-0" aria-hidden="true" />
            {!isCollapsed && <span>Cài đặt</span>}
          </a>
          <button
            type="button"
            data-test="app-shell-sign-out"
            title={isCollapsed ? 'Đăng xuất' : undefined}
            onClick={() => void signOut()}
            className={`flex h-10 w-full items-center gap-3 rounded-[var(--radius-ui)] px-3 text-[15px] font-medium text-danger transition-colors hover:bg-[var(--color-danger-soft)] ${
              isCollapsed ? 'justify-center px-0' : ''
            }`}
          >
            <LogOut className="size-5 shrink-0" aria-hidden="true" />
            {!isCollapsed && <span>Đăng xuất</span>}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-dvh bg-background lg:h-dvh lg:overflow-hidden">
      <aside
        data-test="app-shell-sidebar"
        className={`hidden h-full shrink-0 border-r border-border bg-surface lg:block ${collapsed ? 'w-[72px]' : 'w-[264px]'}`}
      >
        {renderNavContent(false)}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Đóng menu"
            data-test="mobile-nav-backdrop"
            className="fixed inset-0 bg-[var(--overlay)]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-[280px] border-r border-border bg-surface">
            {renderNavContent(true)}
          </aside>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:overflow-y-auto">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-border bg-surface px-4 lg:px-6">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <button data-test="shop-layout-action-6"
              type="button"
              aria-label="Mở menu"
              onClick={() => setMobileOpen(true)}
              className="rounded-[var(--radius-ui)] p-2 text-foreground hover:bg-[var(--color-hover)] lg:hidden"
            >
              <Menu className="size-5" aria-hidden="true" />
            </button>
            <button data-test="shop-layout-action-7"
              type="button"
              aria-label="Thu gọn hoặc mở thanh bên"
              onClick={() => setCollapsed((c) => !c)}
              className="hidden rounded-[var(--radius-ui)] p-2 text-foreground hover:bg-[var(--color-hover)] lg:inline-flex"
            >
              <PanelLeft className="size-5" aria-hidden="true" />
            </button>
            <div className="min-w-0 flex-1 max-w-[520px]">{topSearch}</div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <a data-test="shop-layout-action-8" aria-label="Bán tại quầy"
              href="#/sales/new"
              className="inline-flex h-10 items-center gap-2 rounded-[var(--radius-ui)] bg-[var(--primary-bg)] px-3.5 text-sm font-medium text-on-primary transition-colors hover:opacity-95"
            >
              <ShoppingCart className="size-4" aria-hidden="true" />
              <span className="hidden sm:inline">Bán tại quầy</span>
            </a>
            <ModeToggle />
            {topBell}
            <div className="hidden h-6 w-px bg-border sm:block" />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  data-test="app-shell-user"
                  aria-label="Tài khoản"
                  className="flex items-center gap-2.5 rounded-full p-1 pr-2 transition-colors hover:bg-[var(--color-hover)]"
                >
                  <LetterAvatar name={user.displayName} seed={user.id} round />
                  <span className="hidden text-left sm:block">
                    <span className="block text-sm font-medium text-foreground">{user.displayName}</span>
                    <span className="block text-xs text-muted-foreground">{roleLabel(role)}</span>
                  </span>
                  <ChevronDown className="hidden size-4 text-muted-foreground sm:block" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-48">
                <DropdownMenuItem onClick={() => navigate('/account')}>
                  <UserRound className="mr-2 size-4" aria-hidden="true" />
                  Tài khoản
                </DropdownMenuItem>
                <DropdownMenuItem onClick={() => navigate('/settings')}>
                  <Settings className="mr-2 size-4" aria-hidden="true" />
                  Cài đặt
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem className="text-danger" onClick={() => void signOut()}>
                  <LogOut className="mr-2 size-4" aria-hidden="true" />
                  Đăng xuất
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
