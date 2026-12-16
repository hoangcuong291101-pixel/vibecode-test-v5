import type { ReactNode } from 'react';

type PageTitleProps = {
  title: string;
  testPrefix?: string;
  // Number next to the title, shown in a bordered box (for example how many open tasks).
  count?: number;
  actions?: ReactNode;
  // Small element before the title (a team swatch).
  lead?: ReactNode;
};

// Page head: large title (36/40 on desktop, 28/32 on phones), optional count box, actions on the right.
export default function PageTitle({ title, count, actions, lead, testPrefix }: PageTitleProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-4">
      <div className="flex min-w-0 items-center gap-4">
        {lead}
        <h1 data-test={testPrefix && `${testPrefix}-title`} className="min-w-0 text-[28px] leading-8 font-semibold wrap-anywhere text-foreground md:text-4xl md:leading-10">{title}</h1>
        {count !== undefined && (
          <span data-test={testPrefix && `${testPrefix}-count`} className="inline-grid h-10 min-w-12 place-items-center rounded-ui border border-border bg-surface px-3 text-xl leading-7 font-medium tabular-nums md:h-12 md:text-2xl md:leading-8">
            {count}
          </span>
        )}
      </div>
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </header>
  );
}
