import type { CategoryColor, CategoryIcon as CategoryIconKey } from 'backend/contract';
import { CATEGORY_ICON_MAP, CAT_BG_CLASS } from './category-icons';
import { cn } from '../../core/lib/utils';

type CategoryIconProps = {
  icon: CategoryIconKey;
  color: CategoryColor;
  size?: 'sm' | 'md';
  className?: string;
};

export default function CategoryIcon({ icon, color, size = 'md', className }: CategoryIconProps) {
  const Icon = CATEGORY_ICON_MAP[icon] ?? CATEGORY_ICON_MAP['circle-ellipsis'];
  return (
    <span
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-ui',
        size === 'sm' ? 'size-8' : 'size-10',
        CAT_BG_CLASS[color],
        className,
      )}
    >
      <Icon className={size === 'sm' ? 'size-4' : 'size-5'} aria-hidden="true" />
    </span>
  );
}
