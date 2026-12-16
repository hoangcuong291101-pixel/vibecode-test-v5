import type { Category } from '../../core/api/cashbook-types';
import { cn } from '../../core/lib/utils';
import CategoryIcon from './CategoryIcon';

type CategoryGridProps = {
  categories: Category[];
  selectedId: number | null;
  onSelect: (id: number) => void;
  testId?: string;
};

export default function CategoryGrid({ categories, selectedId, onSelect, testId = 'category-grid' }: CategoryGridProps) {
  return (
    <div data-test={testId} className="grid grid-cols-4 gap-2">
      {categories.map((cat) => {
        const selected = cat.id === selectedId;
        return (
          <button
            key={cat.id}
            type="button"
            data-test={`${testId}-item`}
            data-id={cat.id}
            aria-pressed={selected}
            onClick={() => onSelect(cat.id)}
            className={cn(
              'flex flex-col items-center gap-1.5 rounded-ui border p-2 text-center transition-colors',
              selected
                ? 'border-ring bg-hover text-foreground font-medium'
                : 'border-transparent hover:bg-hover text-muted-foreground',
            )}
          >
            <CategoryIcon icon={cat.icon} color={cat.color} size="sm" />
            <span className="w-full truncate text-xs">{cat.name}</span>
          </button>
        );
      })}
    </div>
  );
}
