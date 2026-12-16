import { LogOut, PanelLeftClose, PanelLeftOpen, Wallet } from 'lucide-react';
import { appName, appSubtitle } from '../app-config';
import { Button } from '../components/ui/button';
import { cn } from '../lib/utils';
import { useAuth } from '../../modules/auth/index';
import { NAV_GROUPS } from '../nav';

type AppSidebarProps = {
  currentPath: string;
  overdueCount: number;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onNavigate?: () => void;
};

export default function AppSidebar({
  currentPath,
  overdueCount,
  collapsed = false,
  onToggleCollapse,
  onNavigate,
}: AppSidebarProps) {
  const { user, signOut } = useAuth();

  return (
    <div className="flex h-full flex-col justify-between px-3 py-5">
      <div className="flex flex-col gap-6">
        <div className={cn('flex items-center', collapsed ? 'justify-center' : 'justify-between px-2')}>
          <a data-test="sidebar-on-navigate" href="#/" onClick={onNavigate} className="flex items-center gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-ui bg-primary text-primary-foreground">
              <Wallet className="size-5" aria-hidden="true" />
            </span>
            {!collapsed && (
              <div className="min-w-0">
                <p className="truncate text-lg leading-6 font-semibold text-foreground">{appName}</p>
                <p className="truncate text-xs text-muted-foreground">{appSubtitle}</p>
              </div>
            )}
          </a>
          {onToggleCollapse && !collapsed && (
            <Button data-test="sidebar-thu-gon-thanh-ben"
              type="button"
              variant="ghost"
              size="icon"
              onClick={onToggleCollapse}
              aria-label="Thu gọn thanh bên"
              className="hidden size-8 text-muted-foreground lg:inline-flex"
            >
              <PanelLeftClose className="size-4" />
            </Button>
          )}
        </div>

        {onToggleCollapse && collapsed && (
          <div className="hidden justify-center lg:flex">
            <Button data-test="sidebar-mo-rong-thanh-ben"
              type="button"
              variant="ghost"
              size="icon"
              onClick={onToggleCollapse}
              aria-label="Mở rộng thanh bên"
              className="size-8 text-muted-foreground"
            >
              <PanelLeftOpen className="size-4" />
            </Button>
          </div>
        )}

        <nav aria-label="Điều hướng chính" className="flex flex-col gap-5">
          {NAV_GROUPS.map((group) => (
            <div key={group.title} className="flex flex-col gap-1">
              {!collapsed && (
                <p className="px-3 pb-1 text-xs font-medium text-muted-foreground">{group.title}</p>
              )}
              {group.items.map((item) => {
                const active = currentPath === item.path;
                const Icon = item.icon;
                return (
                  <a
                    key={item.path}
                    href={`#${item.path}`}
                    data-test={item.testId}
                    aria-current={active ? 'page' : undefined}
                    onClick={onNavigate}
                    title={collapsed ? item.label : undefined}
                    className={cn(
                      'group flex h-12 items-center gap-3 rounded-ui px-2 transition-colors',
                      collapsed && 'justify-center px-0',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-10 shrink-0 place-items-center rounded-full transition-colors',
                        active
                          ? 'bg-primary text-primary-foreground'
                          : 'text-muted-foreground group-hover:bg-hover group-hover:text-foreground',
                      )}
                    >
                      <Icon className="size-5" aria-hidden="true" />
                    </span>
                    {!collapsed && (
                      <span
                        className={cn(
                          'flex-1 truncate text-[15px]',
                          active ? 'font-semibold text-foreground' : 'font-normal text-muted-foreground group-hover:text-foreground',
                        )}
                      >
                        {item.label}
                      </span>
                    )}
                    {!collapsed && item.path === '/debts' && overdueCount > 0 && (
                      <span className="text-xs font-medium tabular-nums text-muted-foreground">
                        {overdueCount}
                      </span>
                    )}
                  </a>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      <div className={cn('border-t border-border pt-4', collapsed ? 'flex justify-center' : 'px-2')}>
        {collapsed ? (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            data-test="sidebar-sign-out"
            aria-label="Đăng xuất"
            onClick={() => void signOut()}
          >
            <LogOut className="size-4" />
          </Button>
        ) : (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <p data-test="sidebar-account" className="truncate text-sm font-semibold text-foreground">
                  {user.displayName}
                </p>
                <p className="truncate text-xs text-muted-foreground">@{user.username}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-test="sidebar-sign-out"
                onClick={() => void signOut()}
                className="shrink-0 gap-1.5 text-muted-foreground"
              >
                <LogOut className="size-4" />
                Đăng xuất
              </Button>
            </div>
            <p className="text-[11px] leading-4 text-muted-foreground">
              Sổ thu chi, dữ liệu lưu trong tài khoản của bạn.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
