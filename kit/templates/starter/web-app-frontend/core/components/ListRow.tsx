import type { ReactNode } from 'react';

type ListRowProps = {
  leading?: ReactNode;
  actions?: ReactNode;
  done?: boolean;
  children: ReactNode;
};

// Use inside <ul>/<ol>; renders an <li>. On phones the actions move to their own line under the text.
export default function ListRow({ leading, actions, done = false, children }: ListRowProps) {
  return (
    <li
      className="group/row flex items-center gap-3 border-b border-border px-4 py-3 transition-colors last:border-b-0 hover:bg-accent max-sm:flex-wrap max-sm:gap-y-2"
      data-done={done || undefined}
    >
      {leading}
      <div className="min-w-0 flex-1 [overflow-wrap:anywhere] group-data-[done=true]/row:text-muted-foreground group-data-[done=true]/row:line-through">{children}</div>
      {actions && <div className="flex flex-none gap-2 max-sm:w-full max-sm:justify-end">{actions}</div>}
    </li>
  );
}
