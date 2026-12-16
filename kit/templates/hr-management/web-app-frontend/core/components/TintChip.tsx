import type { ReactNode } from 'react';
import { cn } from '../lib/utils';
import type { TintColor } from '../api/hr';

const TINT_CLASSES: Record<TintColor, string> = {
  gray: 'bg-[var(--tint-gray-bg)] text-[var(--tint-gray-ink)]',
  red: 'bg-[var(--tint-red-bg)] text-[var(--tint-red-ink)]',
  orange: 'bg-[var(--tint-orange-bg)] text-[var(--tint-orange-ink)]',
  yellow: 'bg-[var(--tint-yellow-bg)] text-[var(--tint-yellow-ink)]',
  green: 'bg-[var(--tint-green-bg)] text-[var(--tint-green-ink)]',
  teal: 'bg-[var(--tint-teal-bg)] text-[var(--tint-teal-ink)]',
  blue: 'bg-[var(--tint-blue-bg)] text-[var(--tint-blue-ink)]',
  purple: 'bg-[var(--tint-purple-bg)] text-[var(--tint-purple-ink)]',
};

export function TintChip({
  color = 'gray',
  icon,
  children,
  className,
}: {
  color?: TintColor;
  icon?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        'inline-flex h-7 items-center gap-1.5 rounded-[var(--radius-ui)] px-2.5 text-[13px] font-medium whitespace-nowrap',
        TINT_CLASSES[color] ?? TINT_CLASSES.gray,
        className,
      )}
    >
      {icon}
      <span>{children}</span>
    </span>
  );
}

const AVATAR_PALETTE: TintColor[] = ['blue', 'teal', 'purple', 'green', 'orange', 'red', 'yellow', 'gray'];

export function InitialsAvatar({
  name,
  size = 'md',
  className,
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
      : (parts[0]?.slice(0, 2) ?? 'NV').toUpperCase();

  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  const color = AVATAR_PALETTE[hash % AVATAR_PALETTE.length];

  const sizeClass = size === 'sm' ? 'size-8 text-xs' : size === 'lg' ? 'size-16 text-xl' : 'size-12 text-sm';

  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold',
        sizeClass,
        TINT_CLASSES[color],
        className,
      )}
    >
      {initials}
    </span>
  );
}
