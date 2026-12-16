import type { ReactNode } from 'react';
import { appName } from '../app-config';
import ModeToggle from '../components/ModeToggle';
import { Toaster } from '../components/ui/sonner';

type AppLayoutProps = { children: ReactNode };

export default function AppLayout({ children }: AppLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col bg-page">
      <header className="sticky top-0 z-20 border-b border-border bg-page">
        <div className="mx-auto flex h-14 w-full max-w-[960px] items-center justify-between px-4 sm:px-8">
          <span className="font-semibold text-foreground">{appName}</span>
          <ModeToggle />
        </div>
      </header>
      <main data-test="app-main" className="mx-auto w-full max-w-[960px] flex-1 px-4 py-6 sm:px-8 sm:py-10">
        {children}
      </main>
      <Toaster />
    </div>
  );
}
