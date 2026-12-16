const AVATAR_TONES = [
  'bg-[var(--avatar-1-bg)] text-[var(--avatar-1-fg)]',
  'bg-[var(--avatar-2-bg)] text-[var(--avatar-2-fg)]',
  'bg-[var(--avatar-3-bg)] text-[var(--avatar-3-fg)]',
  'bg-[var(--avatar-4-bg)] text-[var(--avatar-4-fg)]',
  'bg-[var(--avatar-5-bg)] text-[var(--avatar-5-fg)]',
  'bg-[var(--avatar-6-bg)] text-[var(--avatar-6-fg)]',
];

function initialChar(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/);
  const last = parts[parts.length - 1] ?? trimmed;
  return last[0]?.toUpperCase() ?? '?';
}

export default function LetterAvatar({
  name,
  seed = 0,
  size = 'md',
  round = false,
}: {
  name: string;
  seed?: number;
  size?: 'sm' | 'md' | 'lg';
  round?: boolean;
}) {
  const tone = AVATAR_TONES[Math.abs(seed) % AVATAR_TONES.length];
  const sizeClass =
    size === 'sm' ? 'size-8 text-xs' : size === 'lg' ? 'size-12 text-base' : 'size-9 text-sm';
  const radiusClass = round ? 'rounded-full' : 'rounded-lg';
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center font-semibold ${sizeClass} ${radiusClass} ${tone}`}
    >
      {initialChar(name)}
    </span>
  );
}
