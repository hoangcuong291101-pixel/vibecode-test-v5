import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Menu, Plus } from 'lucide-react';
import { listDebts } from '../../modules/debts/debts-api';
import Fab from '../components/Fab';
import ModeToggle from '../components/ModeToggle';
import { Button } from '../components/ui/button';
import { Sheet, SheetContent, SheetTitle } from '../components/ui/sheet';
import { cn } from '../lib/utils';
import { useQuickAdd } from '../../modules/wallet-ledger/QuickAddProvider';
import { useRoute } from '../router';
import AppSidebar from './AppSidebar';

export default function CashbookLayout({ children }: { children: ReactNode }) {
  const { path } = useRoute();
  const { openNew, dataVersion } = useQuickAdd();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem('sidebar-collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [overdueCount, setOverdueCount] = useState(0);
  const mainRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (mainRef.current) mainRef.current.scrollTop = 0;
  }, [path]);

  useEffect(() => {
    let active = true;
    listDebts({ status: 'overdue' }).then(
      (res) => {
        if (active) setOverdueCount(res.totals.overdueCount);
      },
      () => {},
    );
    return () => {
      active = false;
    };
  }, [dataVersion]);

  function toggleCollapse() {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar-collapsed', next ? '1' : '0');
      } catch {
        // ignore
      }
      return next;
    });
  }

  return (
    <div className="flex min-h-dvh w-full bg-page text-foreground">
      <aside
        data-test="app-sidebar"
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 overflow-y-auto bg-page lg:block',
          collapsed ? 'w-20' : 'w-64',
        )}
      >
        <AppSidebar
          currentPath={path}
          overdueCount={overdueCount}
          collapsed={collapsed}
          onToggleCollapse={toggleCollapse}
        />
      </aside>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent side="left" className="w-72 bg-page p-0" data-test="app-drawer">
          <SheetTitle className="sr-only">Menu điều hướng</SheetTitle>
          <AppSidebar
            currentPath={path}
            overdueCount={overdueCount}
            onNavigate={() => setDrawerOpen(false)}
          />
        </SheetContent>
      </Sheet>

      <main ref={mainRef} data-test="app-main" className="min-w-0 flex-1 px-4 py-5 pb-24 lg:px-8 lg:py-8 lg:pb-10">
        <div className="mx-auto max-w-[1440px]">
          <div className="mb-4 flex items-center justify-between gap-3 lg:hidden">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              data-test="app-open-menu"
              aria-label="Mở menu"
              onClick={() => setDrawerOpen(true)}
            >
              <Menu className="size-5" />
            </Button>
            <div className="flex items-center gap-2">
              <ModeToggle />
              <Button data-test="app-open-new"
                type="button"
                size="sm"
                className="rounded-pill gap-1.5"
                onClick={() => openNew()}
              >
                <Plus className="size-4" />
                Giao dịch
              </Button>
            </div>
          </div>
          {children}
        </div>
      </main>

      <Fab onClick={() => openNew()} />
    </div>
  );
}
