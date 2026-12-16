import type { ReactNode } from 'react';
import type { LabelColor } from '../api/types';
import { cn } from '../lib/utils';
import { COLOR_TONE } from './label-colors';

type LabelChipProps = { name: string; color: LabelColor; className?: string; children?: ReactNode };

// Pastel label pill (12/16, 500). `children` goes after the name (for example a remove button).
export default function LabelChip({ name, color, className, children }: LabelChipProps) {
  return (
    <span className={cn('inline-flex h-6 items-center gap-1 rounded-ui px-2 text-xs leading-4 font-medium whitespace-nowrap', COLOR_TONE[color], className)}>
      {name}
      {children}
    </span>
  );
}
