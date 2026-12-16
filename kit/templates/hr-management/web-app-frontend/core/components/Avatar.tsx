import { useEffect, useState } from 'react';
import { UserRound } from 'lucide-react';
import type { LabelColor } from '../api/types';
import { cn } from '../lib/utils';
import { COLOR_TONE, LABEL_COLORS } from './label-colors';

type AvatarProps = {
  // null means "not assigned": a dashed empty circle.
  user: { id: number; displayName: string; avatarUrl?: string | null } | null;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
};

// "Nguyễn Lan" -> "NL"; one word -> its first letter.
export function initialsOf(displayName: string): string {
  const words = displayName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return '?';
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : '';
  return (first + last).toLocaleUpperCase('vi');
}

// Color follows the user id so a person keeps the same color everywhere.
export function avatarColor(userId: number): LabelColor {
  return LABEL_COLORS[userId % LABEL_COLORS.length];
}

export default function Avatar({ user, size = 'md', className }: AvatarProps) {
  const sizeClass = { sm: 'size-6', md: 'size-8', lg: 'size-12', xl: 'size-24' }[size];
  const textClass = size === 'xl' ? 'text-3xl leading-9' : size === 'lg' ? 'text-base leading-6' : 'text-xs leading-4';
  const url = user?.avatarUrl ?? null;
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  // A new picture gets a fresh chance to load.
  useEffect(() => setFailedUrl(null), [url]);
  if (!user) {
    return (
      <span
        role="img"
        aria-label="Chưa giao"
        title="Chưa giao"
        className={cn('inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-muted-foreground text-muted-foreground', sizeClass, className)}
      >
        <UserRound className="size-3.5" aria-hidden="true" />
      </span>
    );
  }
  if (url && failedUrl !== url) {
    return (
      <img
        src={url}
        alt=""
        aria-label={user.displayName}
        title={user.displayName}
        onError={() => setFailedUrl(url)}
        className={cn('inline-block shrink-0 rounded-full object-cover', sizeClass, className)}
      />
    );
  }
  return (
    <span
      title={user.displayName}
      className={cn('inline-flex shrink-0 items-center justify-center rounded-full font-semibold', textClass, sizeClass, COLOR_TONE[avatarColor(user.id)], className)}
    >
      <span aria-hidden="true">{initialsOf(user.displayName)}</span>
      <span className="sr-only">{user.displayName}</span>
    </span>
  );
}
