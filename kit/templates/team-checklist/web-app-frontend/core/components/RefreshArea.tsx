import type { ReactNode } from 'react';
import { cn } from '../lib/utils';

type RefreshAreaProps = { refreshing: boolean; children: ReactNode; className?: string };

// Wraps a list while it reloads: the old content stays, fades a little, and a thin progress line runs on top.
// Pair it with useLoader().refreshing so filters, tabs and pages never flash a skeleton.
export default function RefreshArea({ refreshing, children, className }: RefreshAreaProps) {
  return (
    <div aria-busy={refreshing} className={cn('relative flex flex-col gap-4', className)}>
      <div aria-hidden="true" className={cn('pointer-events-none absolute inset-x-0 -top-2 h-0.5 overflow-hidden rounded-full transition-opacity', refreshing ? 'opacity-100' : 'opacity-0')}>
        {refreshing && <div className="h-full w-2/5 animate-progress bg-primary" />}
      </div>
      <div className={cn('flex flex-col gap-4 transition-opacity', refreshing && 'opacity-60')}>{children}</div>
    </div>
  );
}
