import type { LabelColor } from '../api/types';
import { cn } from '../lib/utils';
import { COLOR_SWATCH } from './label-colors';

type TeamSwatchProps = { color: LabelColor; size?: 'sm' | 'lg' | 'xl'; className?: string };

const SIZES = { sm: 'size-3.5 rounded-sm', lg: 'size-6 rounded-lg', xl: 'size-12 rounded-card' } as const;

// Colored square for a team. Decorative: the team name is always next to it.
export default function TeamSwatch({ color, size = 'sm', className }: TeamSwatchProps) {
  return <span aria-hidden="true" className={cn('team-swatch inline-block shrink-0', SIZES[size], COLOR_SWATCH[color], className)} />;
}
