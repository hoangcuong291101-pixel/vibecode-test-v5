import { Check } from 'lucide-react';
import type { LabelRef } from '../api/types';
import { cn } from '../lib/utils';
import { COLOR_TONE } from './label-colors';

type LabelToggleProps = {
  labels: LabelRef[];
  testId?: string;
  errorId?: string;
  // Ids of the chosen labels.
  value: number[];
  onChange: (ids: number[]) => void;
  // Shown when there is no label to pick.
  emptyText?: string;
};

// Every label as a colored chip: faded with an outline when off, full color with a check when on.
export default function LabelToggle({ labels, value, onChange, testId, errorId, emptyText = 'Chưa có nhãn.' }: LabelToggleProps) {
  if (labels.length === 0) return <p data-test={testId && `${testId}-empty`} className="py-2 text-sm text-muted-foreground">{emptyText}</p>;
  return (
    <div role="group" aria-label="Nhãn" className="flex flex-wrap gap-2">
      {labels.map((label) => {
        const on = value.includes(label.id);
        return (
          <button
            key={label.id}
            data-test={testId}
            data-id={label.id}
            type="button"
            aria-pressed={on}
            aria-describedby={errorId}
            onClick={() => onChange(on ? value.filter((id) => id !== label.id) : [...value, label.id])}
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded-ui border px-2.5 text-xs leading-4 font-medium whitespace-nowrap transition-[opacity,box-shadow] outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 active:scale-[0.98]',
              COLOR_TONE[label.color],
              on ? 'border-transparent' : 'border-border opacity-45 hover:opacity-75',
            )}
          >
            {on && <Check className="size-3" strokeWidth={3} aria-hidden="true" />}
            {label.name}
          </button>
        );
      })}
    </div>
  );
}
