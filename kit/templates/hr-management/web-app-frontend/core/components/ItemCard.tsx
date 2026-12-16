import type { ReactNode } from 'react';
import { cn } from '../lib/utils';

type ItemCardProps = {
  // Line 1: the name, then `aside` (a group or team tag) after it.
  title: ReactNode;
  aside?: ReactNode;
  // Line 2: one or two lines of text, cut with "…". Left out when empty.
  description?: string;
  // Line 3: small facts, separated by thin vertical bars. Empty items are skipped.
  meta?: ReactNode[];
  // Controls on the right (status select, icon buttons). They do not open the card.
  actions?: ReactNode;
  // Clicking the body of the card.
  onOpen: () => void;
  // Dims the title (finished item).
  muted?: boolean;
  selected?: boolean;
  className?: string;
  testPrefix?: string;
  itemId?: string | number;
  compact?: boolean;
  openTestId?: string;
};

// A bordered card with three lines on the left (title + tag / description / meta) and controls on the right.
// The body is one button; the controls sit beside it, so nothing is nested inside a button.
export default function ItemCard({ title, aside, description, meta = [], actions, onOpen, muted = false, selected = false, className, testPrefix, itemId, compact = false, openTestId }: ItemCardProps) {
  const facts = meta.filter(Boolean);
  return (
    <div
      data-test={testPrefix && `${testPrefix}-row`}
      data-id={itemId}
      className={cn(
        'relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 rounded-ui border border-border bg-surface px-3 py-3 transition-colors max-sm:grid-cols-1 max-sm:gap-y-2',
        compact ? 'flex flex-col items-stretch gap-2 hover:[background-color:color-mix(in_srgb,var(--color-surface)_96%,var(--color-ink))]' : 'hover:bg-hover',
        selected && 'before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary',
        selected && !compact && 'bg-hover',
        className,
      )}
    >
      <button data-test={openTestId ?? (testPrefix && `${testPrefix}-open`)} type="button" onClick={onOpen} className={cn('flex min-w-0 flex-col gap-1 rounded-ui text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50', compact && 'pr-8')}>
        <span className={cn('flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1', compact && 'flex-col items-start')}>
          <span className={cn('text-sm leading-5 font-medium wrap-anywhere', muted && 'text-muted-foreground')}>{title}</span>
          {aside}
        </span>
        {description && <span data-test={testPrefix && `${testPrefix}-description`} className="line-clamp-2 text-sm leading-5 text-muted-foreground wrap-anywhere">{description}</span>}
        {facts.length > 0 && (
          <span className="flex flex-wrap items-center gap-2 text-xs leading-4 font-medium text-muted-foreground">
            {facts.map((item, index) => (
              <span key={index} className="inline-flex items-center gap-2">
                {index > 0 && <span aria-hidden="true" className="h-3 w-px bg-border" />}
                {item}
              </span>
            ))}
          </span>
        )}
      </button>
      {actions && <div className="flex items-center gap-1">{actions}</div>}
    </div>
  );
}
