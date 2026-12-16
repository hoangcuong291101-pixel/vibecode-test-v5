import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Menu } from 'lucide-react';
import { Button } from '../components/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../components/ui/sheet';
import { Toaster } from '../components/ui/sonner';
import { appName } from '../app-config';
import { useRoute } from '../router';
import CreateTeamSheet from './CreateTeamSheet';
import SidebarContent from './SidebarContent';
import { useSidebarData } from './use-sidebar-data';

type AppLayoutProps = {
  children: ReactNode;
  // Opens the "Tạo việc" sheet (owned by the shell so it can also be reached from a team page).
  onQuickAdd: () => void;
};

// Full-screen shell (desktop): side bar on the left (260 px, full height), the screen on the right.
// Phones: no frame, a slim top bar with a menu button that opens the side bar as a drawer.
export default function AppLayout({ children, onQuickAdd }: AppLayoutProps) {
  const data = useSidebarData();
  const { path } = useRoute();
  const mainRef = useRef<HTMLElement>(null);
  // A new page starts at the top (query changes such as filters keep the scroll position).
  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [path]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [teamSheetOpen, setTeamSheetOpen] = useState(false);

  const sidebar = (
    <SidebarContent data={data} onQuickAdd={onQuickAdd} onCreateTeam={() => setTeamSheetOpen(true)} onNavigate={() => setDrawerOpen(false)} />
  );

  return (
    <div className="h-dvh">
      <div className="grid h-dvh bg-page md:grid-cols-[260px_minmax(0,1fr)] md:overflow-clip">
        <aside data-test="app-sidebar" aria-label="Thanh bên" className="hidden min-h-0 border-r border-border bg-sidebar md:block">
          {sidebar}
        </aside>
        <div className="flex min-h-0 min-w-0 flex-col">
          <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b border-border bg-page px-4 md:hidden">
            <Button data-test="app-open-menu" variant="ghost" size="icon" aria-label="Mở menu" onClick={() => setDrawerOpen(true)}>
              <Menu className="size-5" aria-hidden="true" />
            </Button>
            <span className="font-semibold">{appName}</span>
          </header>
          <main data-test="app-main" ref={mainRef} className="min-h-0 min-w-0 flex-1 overflow-x-clip overflow-y-auto px-4 pt-4 pb-12 md:px-8 md:pt-8 md:pb-20">{children}</main>
        </div>
      </div>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent data-test="app-drawer" closeTestId="app-drawer-close" side="left" className="w-[min(18rem,85vw)] gap-0 rounded-r-card bg-sidebar p-0 md:hidden">
          <SheetTitle className="sr-only">Menu chính</SheetTitle>
          <SheetDescription className="sr-only">Điều hướng giữa các màn hình</SheetDescription>
          {sidebar}
        </SheetContent>
      </Sheet>
      <CreateTeamSheet open={teamSheetOpen} onOpenChange={setTeamSheetOpen} />
      <Toaster />
    </div>
  );
}
