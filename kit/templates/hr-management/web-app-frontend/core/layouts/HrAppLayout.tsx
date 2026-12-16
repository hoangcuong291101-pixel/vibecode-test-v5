import { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '../components/ui/sheet';
import { Toaster } from '../components/ui/sonner';
import type { Workspace } from '../api/types';
import { useRoute } from '../router';
import CreateTeamSheet from './CreateTeamSheet';
import SidebarContent from './SidebarContent';
import TopBar from './TopBar';
import type { Role } from '../hr-roles';

type AppLayoutProps = {
  workspaces: Workspace[];
  activeWorkspace: Workspace;
  onSelectWorkspace: (ws: Workspace) => void;
  children: ReactNode;
};

export default function AppLayout({
  workspaces,
  activeWorkspace,
  onSelectWorkspace,
  children,
}: AppLayoutProps) {
  const { path } = useRoute();
  const mainRef = useRef<HTMLElement>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [teamSheetOpen, setTeamSheetOpen] = useState(false);

  useEffect(() => {
    mainRef.current?.scrollTo({ top: 0 });
  }, [path]);

  const sidebar = (
    <SidebarContent
      workspaces={workspaces}
      activeWorkspace={activeWorkspace}
      onSelectWorkspace={onSelectWorkspace}
      onCreateWorkspace={() => setTeamSheetOpen(true)}
      onNavigate={() => setDrawerOpen(false)}
    />
  );

  return (
    <div className="h-dvh">
      <div className="grid h-dvh bg-page md:grid-cols-[248px_minmax(0,1fr)] md:overflow-clip">
        <aside data-test="app-sidebar" aria-label="Thanh bên" className="hidden min-h-0 border-r border-border bg-sidebar md:block">
          {sidebar}
        </aside>
        <div className="flex min-h-0 min-w-0 flex-col">
          <TopBar
            workspaceId={activeWorkspace.id}
            role={activeWorkspace.role as Role}
            onOpenDrawer={() => setDrawerOpen(true)}
          />
          <main
            data-test="app-main"
            ref={mainRef}
            className="min-h-0 min-w-0 flex-1 overflow-x-clip overflow-y-auto px-4 pt-5 pb-12 md:px-8 md:pt-7 md:pb-20"
          >
            {children}
          </main>
        </div>
      </div>

      <Sheet open={drawerOpen} onOpenChange={setDrawerOpen}>
        <SheetContent
          data-test="app-drawer"
          closeTestId="app-drawer-close"
          side="left"
          className="w-[min(18rem,85vw)] gap-0 rounded-r-card bg-sidebar p-0 md:hidden"
        >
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
